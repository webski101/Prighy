import { EnvHttpProxyAgent, fetch as ufetch } from "undici";
import { COUNTRIES, type Country } from "../../../lib/countries";
import { canonicalUrl, registrableDomain } from "../gate/url";
import { USER_AGENT } from "../http";
import { log } from "../log";
import type { Candidate } from "../types";

const API = "https://api.gdeltproject.org/api/v2/doc/doc";
const KEYWORDS = "(volunteers OR donated OR rescued OR restored OR planted OR kindness OR breakthrough)";
/** GDELT rejects longer queries ("too short or too long"); 250 characters is known to work. */
export const MAX_QUERY = 250;
export const GAP_MS = 6_500;
/** GDELT is best-effort: past this, remaining countries wait for a later run. */
const BUDGET_MS = 3 * 60_000;
// GDELT's TLS handshake often takes ~10s, which is exactly Node's default connect timeout
const TLS_TIMEOUT = { timeout: 30_000 };
const dispatcher = new EnvHttpProxyAgent({ connect: TLS_TIMEOUT, requestTls: TLS_TIMEOUT });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** mulberry32: tiny deterministic PRNG so rotation is reproducible per round */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick ~8 countries for this run, weighted toward countries with few recent stories
 * (and a static boost for countries that rarely make international headlines).
 */
export function pickCountries(round: number, counts: Record<string, number>, n = 8): Country[] {
  const rand = rng(round * 7919 + 17);
  const pool = COUNTRIES.map((c) => ({ c, w: (c.quiet ? 3 : 1) / (1 + (counts[c.iso] ?? 0)) }));
  const out: Country[] = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = rand() * total;
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      r -= pool[idx].w;
      if (r <= 0) break;
    }
    out.push(pool[idx].c);
    pool.splice(idx, 1);
  }
  return out;
}

export function gdeltQuery(countries: Country[]): string {
  const where = countries.map((c) => `sourcecountry:${c.gdelt}`).join(" OR ");
  return `${KEYWORDS} ${countries.length > 1 ? `(${where})` : where} tone>5`;
}

/** GDELT allows one request every 5s per IP (CI runners share IPs), so OR as many countries as fit into each request. */
export function groupCountries(countries: Country[]): Country[][] {
  const groups: Country[][] = [];
  for (const c of countries) {
    const last = groups.at(-1);
    if (last && gdeltQuery([...last, c]).length <= MAX_QUERY) last.push(c);
    else groups.push([c]);
  }
  return groups;
}

export function gdeltUrl(countries: Country[]): string {
  const p = new URLSearchParams({ query: gdeltQuery(countries), mode: "artlist", format: "json", maxrecords: "75", timespan: "24h", sort: "hybridrel" });
  return `${API}?${p}`;
}

/** GDELT pads punctuation with spaces ("Nigeria : NNPC Donates $6 . 16 Million"); undo that. */
export function cleanGdeltTitle(t: string): string {
  return t
    .replace(/\s+/g, " ")
    .replace(/(\d) ([.,]) (\d)/g, "$1$2$3")
    .replace(/ ([.,:;!?%)\]’'])/g, "$1")
    .replace(/([(\[$£€‘]) /g, "$1")
    .replace(/ ([-–]) /g, " $1 ")
    .trim();
}

function parseSeen(s: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(s || "");
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : "";
}

interface GdeltArticle {
  url: string;
  title: string;
  seendate: string;
  domain: string;
  language: string;
  sourcecountry: string;
}

async function fetchGroup(countries: Country[]): Promise<{ items: Candidate[]; status: string }> {
  const label = countries.map((c) => c.name).join(", ");
  for (let attempt = 0; attempt <= 3; attempt++) {
    let res: Awaited<ReturnType<typeof ufetch>>;
    try {
      res = await ufetch(gdeltUrl(countries), { dispatcher, headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(45_000) });
    } catch (e) {
      if (attempt === 0) {
        await sleep(GAP_MS); // one retry for a dropped connection
        continue;
      }
      const err = e as Error & { cause?: { code?: string; message?: string } };
      return { items: [], status: `error: ${err.message}${err.cause ? ` (${err.cause.code ?? err.cause.message})` : ""}` };
    }
    if (res.status === 429) {
      if (attempt === 3) return { items: [], status: "429 (gave up after 3 retries)" };
      const wait = GAP_MS * 2 ** (attempt + 1);
      log(`gdelt: 429 for ${label}, retry ${attempt + 1}/3 in ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) return { items: [], status: `HTTP ${res.status}` };
    const body = await res.text();
    if (/^Please limit requests/i.test(body.trim())) {
      if (attempt === 3) return { items: [], status: "rate-limited (gave up after 3 retries)" };
      const wait = GAP_MS * 2 ** (attempt + 1);
      log(`gdelt: rate-limit notice for ${label}, retry ${attempt + 1}/3 in ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    let data: { articles?: GdeltArticle[] };
    try {
      data = body.trim() ? JSON.parse(body) : {};
    } catch {
      // GDELT answers query errors as plain text
      return { items: [], status: `bad response: ${body.slice(0, 80)}` };
    }
    const items = (data.articles ?? []).map((a) => ({
      title: cleanGdeltTitle(a.title),
      url: a.url,
      canonical: canonicalUrl(a.url),
      source: a.domain,
      domain: registrableDomain(a.url),
      publishedAt: parseSeen(a.seendate),
      snippet: `Outlet country: ${a.sourcecountry}. Language: ${a.language}.`,
      origin: "gdelt" as const,
      tier: 1,
    }));
    return { items, status: "ok" };
  }
  return { items: [], status: "unreachable" };
}

/** Best-effort: never throws; the run succeeds even if every call fails. */
export async function fetchGdelt(countries: Country[]) {
  const items: Candidate[] = [];
  const report: { country: string; status: string; items: number }[] = [];
  const deadline = Date.now() + BUDGET_MS;
  const queue = groupCountries(countries);
  let first = true;
  for (let group = queue.shift(); group; group = queue.shift()) {
    const isos = group.map((c) => c.iso).join("+");
    if (Date.now() > deadline) {
      report.push({ country: isos, status: "skipped: GDELT time budget used up", items: 0 });
      continue;
    }
    if (!first) await sleep(GAP_MS);
    first = false;
    try {
      const r = await fetchGroup(group);
      if (/unsupported country/i.test(r.status) && group.length > 1) {
        // GDELT rejects the whole query for one name it doesn't know: split to isolate it
        const mid = Math.ceil(group.length / 2);
        queue.push(group.slice(0, mid), group.slice(mid));
        log(`gdelt: ${isos}: unknown country name in the group, splitting`);
        continue;
      }
      items.push(...r.items);
      report.push({ country: isos, status: r.status, items: r.items.length });
      log(`gdelt: ${group.map((c) => c.name).join(", ")}: ${r.status}, ${r.items.length} items`);
    } catch (e) {
      report.push({ country: isos, status: `error: ${(e as Error).message}`, items: 0 });
    }
  }
  return { items, report };
}
