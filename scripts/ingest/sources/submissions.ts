import { canonicalUrl, registrableDomain } from "../gate/url";
import { fetchText, decodeEntities } from "../http";
import { log } from "../log";
import type { Candidate } from "../types";

const API = "https://api.github.com";
export const repo = () => process.env.GITHUB_REPOSITORY || "webski101/prighy";

export async function gh(path: string, init: RequestInit = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN not set");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}

/** Public http(s) URL only: no credentials, no bare IPs, no localhost. */
export function safePublicUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
    if (!h.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function meta(html: string, ...names: string[]): string {
  for (const n of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, "i");
    const m = re.exec(html);
    if (m) return decodeEntities(m[1] ?? m[2]).trim();
  }
  return "";
}

export function pageInfo(html: string) {
  const title = meta(html, "og:title", "twitter:title") || decodeEntities(/<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? "").trim();
  const site = meta(html, "og:site_name", "application-name");
  const description = meta(html, "og:description", "description");
  let date = meta(html, "article:published_time", "datePublished", "pubdate", "publish-date", "date", "dc.date", "DC.date.issued");
  if (!date) date = /"datePublished"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? "";
  if (!date) date = /<time[^>]+datetime=["']([^"']+)["']/i.exec(html)?.[1] ?? "";
  const d = Date.parse(date);
  return { title, site, description, publishedAt: Number.isNaN(d) ? "" : new Date(d).toISOString() };
}

export interface Submission {
  issue: number;
  url: string | null;
  candidate: Candidate | null;
  html: string | null;
  problem?: string;
}

const LABELS: [string, string, string][] = [
  ["submission", "c2410c", "Visitor-submitted story, judged by the hourly job"],
  ["accepted", "15803d", "Passed the gate and was published"],
  ["rejected", "6b6155", "Did not pass the gate"],
];

/** Create the labels the submission flow uses (422 = already exists). */
async function ensureLabels() {
  for (const [name, color, description] of LABELS) {
    await gh(`/repos/${repo()}/labels`, { method: "POST", body: JSON.stringify({ name, color, description }) }).catch(() => undefined);
  }
}

export async function fetchSubmissions(): Promise<Submission[]> {
  if (!process.env.GITHUB_TOKEN) {
    log("submissions: GITHUB_TOKEN not set, skipping");
    return [];
  }
  await ensureLabels();
  let issues: { number: number; body: string | null; title: string; pull_request?: unknown }[];
  try {
    issues = (await gh(`/repos/${repo()}/issues?labels=submission&state=open&per_page=30`)) as typeof issues;
  } catch (e) {
    log(`submissions: ${(e as Error).message}`);
    return [];
  }
  const out: Submission[] = [];
  for (const issue of issues.filter((i) => !i.pull_request)) {
    const raw = /https?:\/\/[^\s<>)"'\]]+/.exec(`${issue.body ?? ""} ${issue.title}`)?.[0];
    const url = raw ? safePublicUrl(raw) : null;
    if (!url) {
      out.push({ issue: issue.number, url: null, candidate: null, html: null, problem: "no public http(s) link found" });
      continue;
    }
    try {
      const { status, text, finalUrl } = await fetchText(url, 8000, "text/html");
      if (status >= 400) {
        out.push({ issue: issue.number, url, candidate: null, html: null, problem: `link returned HTTP ${status}` });
        continue;
      }
      const info = pageInfo(text);
      out.push({
        issue: issue.number,
        url: finalUrl,
        html: text,
        candidate: {
          title: info.title || "(untitled page)",
          url: finalUrl,
          canonical: canonicalUrl(finalUrl),
          source: info.site || registrableDomain(finalUrl),
          domain: registrableDomain(finalUrl),
          publishedAt: info.publishedAt,
          snippet: info.description.slice(0, 400),
          origin: "community",
          tier: 1,
          issue: issue.number,
        },
      });
    } catch (e) {
      out.push({ issue: issue.number, url, candidate: null, html: null, problem: `could not fetch link (${(e as Error).message})` });
    }
  }
  log(`submissions: ${out.length} open`);
  return out;
}

export async function closeWithVerdict(issue: number, body: string, accepted: boolean) {
  await gh(`/repos/${repo()}/issues/${issue}/comments`, { method: "POST", body: JSON.stringify({ body }) });
  await gh(`/repos/${repo()}/issues/${issue}/labels`, {
    method: "POST",
    body: JSON.stringify({ labels: [accepted ? "accepted" : "rejected"] }),
  }).catch(() => undefined);
  await gh(`/repos/${repo()}/issues/${issue}`, {
    method: "PATCH",
    body: JSON.stringify({ state: "closed", state_reason: accepted ? "completed" : "not_planned" }),
  });
}
