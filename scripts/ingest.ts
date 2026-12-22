/**
 * Prighy — hourly ingest.
 * Sources: curated RSS, GDELT DOC 2.0, poidh on Base, visitor submissions (GitHub issues).
 * Gate (fail-closed): dedupe → blocklist → bait → freshness → judge (LLM, or rules fallback) → link + primary-source check.
 * Run: npx tsx scripts/ingest.ts
 */
import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";
import { CATEGORY_STYLES } from "../lib/categories";
import { COUNTRY_BY_ISO, countryName, findCountryInText } from "../lib/countries";
import { editionNumber, SITE_URL } from "../lib/site";
import type { Edition, Outlet, PoidhData, Rejection, State, Story } from "../lib/types";
import { buildFreshEdition } from "./ingest/edition";
import { baitReason } from "./ingest/gate/bait";
import { isBlocked, loadBlocklist } from "./ingest/gate/blocklist";
import { cluster, isNearDuplicate } from "./ingest/gate/dedupe";
import { freshnessReason } from "./ingest/gate/freshness";
import { BATCH_SIZE, createJudge, isProvisional, MAX_CALLS, verdictPasses, type JudgeVerdict } from "./ingest/gate/judge";
import { extractPrimarySources } from "./ingest/gate/primary";
import { canonicalUrl } from "./ingest/gate/url";
import { defaultPassItOn, rulesJudge } from "./ingest/gate/rules";
import { score } from "./ingest/gate/score";
import { fetchText, pool } from "./ingest/http";
import { log } from "./ingest/log";
import { fetchGdelt, pickCountries } from "./ingest/sources/gdelt";
import { syncPoidh } from "./ingest/sources/poidh";
import { fetchAllFeeds, loadFeeds } from "./ingest/sources/rss";
import { closeWithVerdict, fetchSubmissions, type Submission } from "./ingest/sources/submissions";
import { day, defaultState, hash, listDaily, makeSlug, readJson, storiesByDay, writeJson } from "./ingest/store";
import type { Candidate, RejectionRecord } from "./ingest/types";

// Longer connect timeout than Node's 10s default (GDELT is slow to accept connections); honours HTTPS_PROXY when set.
setGlobalDispatcher(new EnvHttpProxyAgent({ connect: { timeout: 30_000 }, headersTimeout: 130_000, bodyTimeout: 60_000 }));

const started = Date.now();
const now = new Date();
const today = day(now);

async function main() {
  const state: State = { ...defaultState(), ...readJson<Partial<State>>("state.json", {}) };
  const index = readJson<Story[]>("index.json", []);
  const byDay = storiesByDay();
  const blocklist = loadBlocklist();
  const feeds = loadFeeds();
  const countryCounts = readJson<{ counts: Record<string, number> }>("countries.json", { counts: {} }).counts;
  const rejections: RejectionRecord[] = [];
  const reject = (c: { title: string; domain: string; issue?: number }, reason: string) => {
    rejections.push({ title: c.title, domain: c.domain, reason, issue: c.issue });
  };

  const judge = await createJudge();
  const judgeName = judge ? `llm:${judge.model}` : "rules";
  log(`judge: ${judgeName}`);
  if (judge && state.lastRun?.judge === "rules") {
    // the rules judge is blunt: give everything it turned away a fair hearing
    state.seen = {};
    log("judge: LLM is back, reconsidering items the rules judge turned away");
  }

  // ---- 1. collect -------------------------------------------------------------------------
  const rss = await fetchAllFeeds(feeds);
  const countries = pickCountries(state.gdeltRound, countryCounts);
  log(`gdelt: this run's countries: ${countries.map((c) => c.name).join(", ")}`);
  // GDELT is uncurated, so its stories need the LLM judge: without one, don't spend minutes fetching them
  if (!judge) log("gdelt: skipped, no LLM judge");
  const gdelt = await fetchGdelt(judge ? countries : []).catch((e) => {
    log(`gdelt: failed entirely: ${(e as Error).message}`);
    return { items: [] as Candidate[], report: [] };
  });
  if (judge) state.gdeltRound++;
  const submissions: Submission[] = await fetchSubmissions();

  const subVerdicts = new Map<number, { accepted: boolean; reason: string; story?: Story }>();
  for (const s of submissions) if (!s.candidate) subVerdicts.set(s.issue, { accepted: false, reason: s.problem ?? "could not read the link" });

  const htmlCache = new Map<string, string>();
  for (const s of submissions) if (s.candidate && s.html) htmlCache.set(s.candidate.canonical, s.html);

  const all: Candidate[] = [...submissions.flatMap((s) => (s.candidate ? [s.candidate] : [])), ...rss.items, ...gdelt.items];
  log(`collected ${all.length} items (rss ${rss.items.length}, gdelt ${gdelt.items.length}, submissions ${submissions.length})`);

  // ---- 2. cheap checks: seen, blocklist, bait, freshness -----------------------------------
  const published = new Map(index.map((s) => [hash(canonicalOf(s)), s]));
  const seenNow = new Set<string>();
  const survivors: Candidate[] = [];
  for (const c of all) {
    const h = hash(c.canonical);
    const isSub = c.origin === "community";
    if (published.has(h)) {
      if (isSub) subVerdicts.set(c.issue!, { accepted: true, reason: "already published", story: published.get(h) });
      continue;
    }
    if (!isSub && (state.seen[h] || seenNow.has(h))) continue;
    seenNow.add(h);
    let reason: string | null = null;
    if (isBlocked(c.domain, blocklist)) reason = "blocklist: PR wire or content farm";
    else reason = baitReason(c.title) ?? freshnessReason(c.publishedAt, now);
    if (reason) {
      state.seen[h] = today;
      reject(c, reason);
      if (isSub) subVerdicts.set(c.issue!, { accepted: false, reason });
      continue;
    }
    survivors.push(c);
  }

  // ---- 3. dedupe & corroboration -----------------------------------------------------------
  const recent = index.filter((s) => now.getTime() - Date.parse(s.publishedAt) < 10 * 86_400_000);
  let merged = 0;
  const clusters = cluster(survivors).map((idx) => idx.map((i) => survivors[i]));
  const reps: { rep: Candidate; members: Candidate[] }[] = [];
  for (const members of clusters) {
    const existing = recent.find((s) => members.some((m) => isNearDuplicate(m.title, s.title)));
    if (existing) {
      // same story, another outlet: count it as corroboration instead of publishing twice
      for (const m of members) {
        if (!existing.outlets.some((o) => o.domain === m.domain)) {
          existing.outlets.push({ domain: m.domain, source: m.source, url: m.url, title: m.title });
        }
        state.seen[hash(m.canonical)] = today;
        if (m.origin === "community") subVerdicts.set(m.issue!, { accepted: true, reason: "already published (added as another outlet)", story: existing });
      }
      existing.receipts.outlets = new Set(existing.outlets.map((o) => o.domain)).size;
      existing.receipts.checks = [...new Set([...existing.receipts.checks, "corroborated"])];
      existing.score = score({ outlets: existing.receipts.outlets, primary: existing.receipts.primarySources.length, tier: tierOf(existing), publishedAt: existing.publishedAt, now });
      merged++;
      continue;
    }
    const rep = [...members].sort((a, b) => (a.origin === "community" ? -1 : 0) - (b.origin === "community" ? -1 : 0) || b.tier - a.tier || b.snippet.length - a.snippet.length)[0];
    reps.push({ rep, members });
  }
  log(`after cheap checks: ${survivors.length} survivors in ${reps.length} clusters, ${merged} merged into existing stories`);

  // ---- 4. judge ----------------------------------------------------------------------------
  const verdicts = new Map<string, JudgeVerdict | { rules: ReturnType<typeof rulesJudge> }>();
  const order = (c: Candidate) => (c.origin === "community" ? 0 : c.origin === "rss" ? 4 - c.tier : 5);
  reps.sort((a, b) => order(a.rep) - order(b.rep) || Date.parse(b.rep.publishedAt) - Date.parse(a.rep.publishedAt));
  if (judge) {
    // leave 2 calls for poidh classification
    const capacity = (MAX_CALLS - 2) * BATCH_SIZE;
    const toJudge = reps.slice(0, capacity).map(({ rep }) => ({
      id: hash(rep.canonical, 8),
      title: rep.title,
      source: rep.source,
      domain: rep.domain,
      publishedAt: rep.publishedAt,
      snippet: rep.snippet,
    }));
    const out = await judge.judge(toJudge);
    for (const [id, v] of out) verdicts.set(id, v);
    log(`judge: ${out.size}/${toJudge.length} verdicts in ${judge.calls} calls`);
    if (!out.size && toJudge.length) {
      // every model is overloaded or out of quota: let the strict rules pass what they can. Those stories are
      // provisional and get re-judged; whatever the rules refuse stays unjudged and waits for the LLM.
      let n = 0;
      for (const { rep } of reps) {
        if (rep.origin !== "rss") continue;
        const v = rulesJudge(rep.title, rep.snippet);
        if (v.pass) verdicts.set(hash(rep.canonical, 8), { rules: v });
        if (v.pass) n++;
      }
      log(`judge: LLM unavailable this run, rules fallback passed ${n}`);
    }
  } else {
    for (const { rep } of reps) if (rep.origin === "rss") verdicts.set(hash(rep.canonical, 8), { rules: rulesJudge(rep.title, rep.snippet) });
  }

  // ---- 4b. stories published by the rules or a lite model get a second look from a stronger one ----
  const removed = new Set<string>();
  let upgraded = 0;
  // the rules judge gets stricter over time: retract anything it published that it would refuse today
  for (const s of index) {
    if (s.receipts.judge !== "rules") continue;
    const again = rulesJudge(s.title);
    if (!again.pass && again.reason !== "rules: no positive keyword") {
      removed.add(s.slug);
      reject(s, again.reason!);
    } else s.country = findCountryInText(s.title) ?? s.country;
  }
  if (judge) {
    const inFeed = new Map(rss.items.map((c) => [c.canonical, c]));
    const room = Math.max(0, MAX_CALLS - 2 - judge.calls) * BATCH_SIZE;
    const pending = index.filter((s) => isProvisional(s.receipts.judge, judge.model) && !removed.has(s.slug) && inFeed.has(canonicalOf(s))).slice(0, room);
    const out = await judge.judge(
      pending.map((s) => ({ id: hash(canonicalOf(s), 8), title: s.title, source: s.source, domain: s.domain, publishedAt: s.publishedAt, snippet: inFeed.get(canonicalOf(s))!.snippet })),
    );
    for (const s of pending) {
      const v = out.get(hash(canonicalOf(s), 8));
      if (!v) continue;
      const why = verdictPasses(v);
      if (why) {
        removed.add(s.slug);
        reject(s, why);
        continue;
      }
      Object.assign(s, { category: v.category, country: v.country, summary: v.summary, passItOn: v.pass_it_on.title ? v.pass_it_on : defaultPassItOn(v.category) });
      Object.assign(s.receipts, {
        judge: `llm:${v.model}`,
        confidence: Math.round(v.confidence * 100) / 100,
        checks: s.receipts.checks.map((c) => (c === "rules-judge" ? "llm-judge" : c)),
      });
      upgraded++;
    }
    if (pending.length) log(`re-judged ${out.size} provisional stories: ${upgraded} kept, ${removed.size} removed`);
  }

  // ---- 5. link + primary-source check, build stories ----------------------------------------
  const accepted: { rep: Candidate; members: Candidate[]; v: JudgeVerdict | null; category: Story["category"]; country: string | null }[] = [];
  for (const { rep, members } of reps) {
    const v = verdicts.get(hash(rep.canonical, 8));
    if (!v) continue; // not judged this run (budget, or GDELT/community without an LLM): retried next run
    const markSeen = () => members.forEach((m) => (state.seen[hash(m.canonical)] = today));
    if ("rules" in v) {
      if (!v.rules.pass) {
        markSeen();
        reject(rep, v.rules.reason!);
        continue;
      }
      accepted.push({ rep, members, v: null, category: v.rules.category!, country: v.rules.country ?? null });
    } else {
      const why = verdictPasses(v);
      if (why) {
        markSeen();
        reject(rep, why);
        if (rep.origin === "community") subVerdicts.set(rep.issue!, { accepted: false, reason: why });
        continue;
      }
      accepted.push({ rep, members, v, category: v.category, country: v.country });
    }
  }

  const newStories: Story[] = [];
  await pool(accepted, 6, async ({ rep, members, v, category, country }) => {
    let html = htmlCache.get(rep.canonical) ?? null;
    let finalUrl = rep.url;
    if (!html) {
      try {
        const res = await fetchText(rep.url, 8000, "text/html");
        if (res.status >= 400) {
          reject(rep, `dead link: HTTP ${res.status}`);
          members.forEach((m) => (state.seen[hash(m.canonical)] = today));
          if (rep.origin === "community") subVerdicts.set(rep.issue!, { accepted: false, reason: `link returned HTTP ${res.status}` });
          return;
        }
        html = res.text;
        finalUrl = res.finalUrl;
      } catch (e) {
        reject(rep, `dead link: ${(e as Error).name === "TimeoutError" ? "timeout" : "unreachable"}`);
        members.forEach((m) => (state.seen[hash(m.canonical)] = today));
        return;
      }
    }
    const primary = extractPrimarySources(html, finalUrl);
    html = null; // never keep article text
    const outlets: Outlet[] = [];
    for (const m of members) if (!outlets.some((o) => o.domain === m.domain)) outlets.push({ domain: m.domain, source: m.source, url: m.url, title: m.title });
    const iso = country && /^[A-Z]{2}$/.test(country) ? country : null;
    const pass = v?.pass_it_on?.title ? v.pass_it_on : defaultPassItOn(category);
    const tier = rep.tier;
    const story: Story = {
      slug: makeSlug(rep.title, rep.canonical, `${category}-${(iso ?? "world").toLowerCase()}`),
      title: rep.title,
      url: rep.url,
      source: rep.source,
      domain: rep.domain,
      publishedAt: rep.publishedAt,
      firstSeenAt: now.toISOString(),
      country: iso,
      category,
      summary: v?.summary || `${CATEGORY_STYLES[category].label} news reported by ${rep.source}${iso ? ` (${countryName(iso)})` : ""}. Read the full story at the source.`,
      passItOn: pass,
      origin: rep.origin,
      ...(rep.issue ? { issue: rep.issue } : {}),
      outlets,
      receipts: {
        outlets: outlets.length,
        primarySources: primary,
        judge: v ? `llm:${v.model}` : "rules",
        confidence: v ? Math.round(v.confidence * 100) / 100 : 0.7,
        checks: ["dedupe", "blocklist", "bait", "freshness", v ? "llm-judge" : "rules-judge", "link-alive", ...(primary.length ? ["primary-source"] : []), ...(outlets.length > 1 ? ["corroborated"] : [])],
      },
      score: score({ outlets: outlets.length, primary: primary.length, tier, publishedAt: rep.publishedAt, now }),
    };
    members.forEach((m) => (state.seen[hash(m.canonical)] = today));
    newStories.push(story);
    if (rep.origin === "community") subVerdicts.set(rep.issue!, { accepted: true, reason: "passed every check", story });
  });
  log(`published ${newStories.length} new stories`);

  // ---- 6. poidh ----------------------------------------------------------------------------
  const prevPoidh = readJson<PoidhData | null>("poidh.json", null);
  let poidhStatus = "skipped";
  try {
    const { data, status } = await syncPoidh(state, prevPoidh, judge);
    writeJson("poidh.json", data);
    poidhStatus = status;
  } catch (e) {
    poidhStatus = `failed: ${(e as Error).message.slice(0, 200)}`;
  }
  log(`poidh: ${poidhStatus}`);

  // ---- 7. submissions: comment verdict + receipts, close ------------------------------------
  for (const s of submissions) {
    const v = subVerdicts.get(s.issue);
    if (!v) continue; // waiting for the LLM judge
    try {
      await closeWithVerdict(s.issue, verdictComment(v), v.accepted);
    } catch (e) {
      log(`submissions: could not close #${s.issue}: ${(e as Error).message}`);
    }
  }

  // ---- 8. write data ------------------------------------------------------------------------
  // dedupe slugs (two different URLs with the same slug)
  const taken = new Set(index.map((s) => s.slug));
  for (const s of newStories) {
    while (taken.has(s.slug)) s.slug = `${s.slug}-${hash(s.url + s.slug, 2)}`;
    taken.add(s.slug);
  }
  const todays = byDay.get(today) ?? [];
  byDay.set(today, [...todays, ...newStories]);
  // merged corroboration updates live in index; mirror them into their daily files
  const indexBySlug = new Map(index.map((s) => [s.slug, s]));
  for (const [d, list] of byDay) {
    const updated = list.filter((s) => !removed.has(s.slug)).map((s) => indexBySlug.get(s.slug) ?? s);
    byDay.set(d, updated);
    writeJson(`stories/${d}.json`, updated);
  }
  const allRecent = [...newStories, ...index].filter((s) => !removed.has(s.slug));
  const nextIndex = [...new Map(allRecent.map((s) => [s.slug, s])).values()]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 500);
  writeJson("index.json", nextIndex);

  const rejectedToday = readJson<Rejection[]>(`rejected/${today}.json`, []);
  const logged = new Set(rejectedToday.map((r) => `${r.title}|${r.domain}|${r.reason}`));
  writeJson(`rejected/${today}.json`, [
    ...rejectedToday,
    ...rejections.filter((r) => !logged.has(`${r.title}|${r.domain}|${r.reason}`)).map((r) => ({ title: r.title, domain: r.domain, reason: r.reason, at: now.toISOString() })),
  ]);

  // countries: per-ISO counts over the last 30 days
  const counts: Record<string, number> = {};
  const cutoff = day(new Date(now.getTime() - 30 * 86_400_000));
  for (const [d, list] of byDay) if (d >= cutoff) for (const s of list) if (s.country) counts[s.country] = (counts[s.country] ?? 0) + 1;
  writeJson("countries.json", {
    updatedAt: now.toISOString(),
    windowDays: 30,
    counts: Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1])),
    names: Object.fromEntries(Object.keys(counts).map((k) => [k, COUNTRY_BY_ISO[k]?.name ?? k])),
  });

  // morning edition: first run after 00:00 UTC
  if (state.lastEditionDate !== today || !listDaily("editions").length || upgraded || removed.size) {
    let pool72 = nextIndex.filter((s) => now.getTime() - Date.parse(s.publishedAt) < 72 * 3_600_000);
    if (pool72.length < 20) pool72 = nextIndex.filter((s) => now.getTime() - Date.parse(s.publishedAt) < 7 * 86_400_000);
    if (pool72.length >= 1) {
      const used = new Set(
        listDaily("editions")
          .filter((f) => f !== `${today}.json`)
          .slice(-7)
          .flatMap((f) => readJson<Edition | null>(`editions/${f}`, null)?.slugs ?? []),
      );
      const { stories, relaxed } = buildFreshEdition(pool72, used);
      const edition: Edition = { number: editionNumber(today), date: today, builtAt: now.toISOString(), slugs: stories.map((s) => s.slug), relaxed };
      writeJson(`editions/${today}.json`, edition);
      state.lastEditionDate = today;
      log(`edition #${edition.number}: ${stories.length} stories${relaxed ? " (relaxed)" : ""}`);
    }
  }

  // prune "seen" after 10 days (freshness gate already rejects anything older than 7)
  const seenCutoff = day(new Date(now.getTime() - 10 * 86_400_000));
  for (const [k, d] of Object.entries(state.seen)) if (d < seenCutoff) delete state.seen[k];

  state.lastRun = {
    at: now.toISOString(),
    durationSec: Math.round((Date.now() - started) / 1000),
    judge: judgeName,
    fetched: { ...rss.counts, gdelt: gdelt.items.length, submissions: submissions.length },
    failedFeeds: rss.failed,
    gdelt: gdelt.report,
    candidates: all.length,
    published: newStories.length,
    merged,
    rejected: rejections.length,
    submissions: submissions.length,
    poidh: poidhStatus,
  };
  writeJson("state.json", state);
  log(`done in ${state.lastRun.durationSec}s: ${newStories.length} published, ${merged} merged, ${rejections.length} rejected`);
}

function canonicalOf(s: Story) {
  // index stores the original url; canonicalize the same way candidates are
  return canonicalUrlCached(s.url);
}
const canonCache = new Map<string, string>();
function canonicalUrlCached(u: string) {
  if (!canonCache.has(u)) canonCache.set(u, canonicalUrl(u));
  return canonCache.get(u)!;
}

function tierOf(s: Story) {
  if (s.origin === "rss") return 3;
  return 1;
}

function verdictComment(v: { accepted: boolean; reason: string; story?: Story }): string {
  if (v.accepted && v.story) {
    const r = v.story.receipts;
    return [
      `✅ **Accepted** — ${v.reason}.`,
      "",
      `**${v.story.title}** (${v.story.source})`,
      `Live at ${SITE_URL}/s/${v.story.slug} (appears after the next deploy, usually within a few minutes).`,
      "",
      "**Receipts**",
      `- Outlets: ${r.outlets}`,
      `- Primary sources: ${r.primarySources.length ? r.primarySources.join(", ") : "none found"}`,
      `- Judge: ${r.judge} (confidence ${r.confidence})`,
      `- Checks passed: ${r.checks.join(", ")}`,
      "",
      "Thank you for adding some good to the world. 🌱",
    ].join("\n");
  }
  return [
    `🚫 **Not published** — ${v.reason}.`,
    "",
    "Prighy only publishes real, recent (last 7 days), positive events from outlets that aren't PR wires, with headlines that aren't clickbait. Every story goes through the same gate; see " +
      `${SITE_URL}/about for the rules and ${SITE_URL}/filtered for what else was kept out today.`,
    "",
    "Thanks for submitting: feel free to send another.",
  ].join("\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
