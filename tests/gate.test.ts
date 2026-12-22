import { afterEach, describe, expect, it, vi } from "vitest";
import { baitReason } from "../scripts/ingest/gate/bait";
import { isBlocked, loadBlocklist } from "../scripts/ingest/gate/blocklist";
import { cluster, isNearDuplicate, jaccard, normalizeTitle, titleTokens } from "../scripts/ingest/gate/dedupe";
import { freshnessReason } from "../scripts/ingest/gate/freshness";
import { rulesJudge, defaultPassItOn } from "../scripts/ingest/gate/rules";
import { canonicalUrl, registrableDomain } from "../scripts/ingest/gate/url";
import { extractPrimarySources, isPrimaryHost } from "../scripts/ingest/gate/primary";
import { createJudge, describeKey, isProvisional, rankModels, sanitizeVerdict, verdictPasses } from "../scripts/ingest/gate/judge";
import { score } from "../scripts/ingest/gate/score";
import { buildEdition, buildFreshEdition, checkEdition } from "../scripts/ingest/edition";
import { makeSlug } from "../scripts/ingest/store";
import { cleanGdeltTitle, gdeltQuery, groupCountries, MAX_QUERY, pickCountries } from "../scripts/ingest/sources/gdelt";
import { keywordKind, resolveUri } from "../scripts/ingest/sources/poidh";
import { safePublicUrl, pageInfo } from "../scripts/ingest/sources/submissions";
import { englishMonths, parseFeed } from "../scripts/ingest/sources/rss";
import type { Story } from "../lib/types";
import { findCountryInText } from "../lib/countries";

describe("bait regex", () => {
  it.each([
    ["You won't believe what this dog did", "you won't believe"],
    ["This reunion will make you cry", "will make you cry"],
    ["The internet is losing it over this baby otter", "internet is losing it"],
    ["Teacher's kind gesture goes viral", "goes viral"],
    ["7 reasons to feel hopeful this week", "listicle"],
    ["12 ways cities are getting greener", "listicle"],
    ["Amazing!! Town saves its library!", "exclamation"],
    ["VILLAGE BUILDS ITS OWN SOLAR GRID IN RECORD TIME", "ALL-CAPS"],
  ])("rejects %s", (title, why) => {
    expect(baitReason(title)).toMatch(new RegExp(why, "i"));
  });

  it.each([
    "Kenya's mangrove restoration passes 1 million trees",
    "NASA and UN team map clean water access in Chad",
    "Bogotá took back its streets with paint and plants",
    "Volunteers rebuild a flooded library in 3 weeks",
    "WHO certifies Georgia malaria-free!",
  ])("accepts %s", (title) => {
    expect(baitReason(title)).toBeNull();
  });
});

describe("blocklist", () => {
  const list = loadBlocklist();
  it("blocks PR wires and their subdomains", () => {
    for (const d of ["prnewswire.com", "www.businesswire.com", "globenewswire.com", "accesswire.com", "einpresswire.com", "prweb.com", "newswire.com", "uk.prnewswire.com"]) {
      expect(isBlocked(d, list)).toBe(true);
    }
  });
  it("blocks content farms", () => {
    expect(isBlocked("boredpanda.com", list)).toBe(true);
    expect(isBlocked("msn.com", list)).toBe(true);
  });
  it("does not block real outlets or lookalikes", () => {
    for (const d of ["goodnewsnetwork.org", "bbc.co.uk", "mongabay.com", "notprnewswire.com"]) expect(isBlocked(d, list)).toBe(false);
  });
});

describe("dedupe", () => {
  it("canonicalizes URLs: strips utm_*, fbclid, www, fragments, trailing slash", () => {
    expect(canonicalUrl("http://www.Example.com/story/?utm_source=x&utm_medium=y&id=3&fbclid=abc#top")).toBe("https://example.com/story?id=3");
    expect(canonicalUrl("https://example.com/a/")).toBe(canonicalUrl("https://example.com/a?utm_campaign=z"));
  });
  it("finds registrable domains", () => {
    expect(registrableDomain("https://news.bbc.co.uk/x")).toBe("bbc.co.uk");
    expect(registrableDomain("https://www.theguardian.com/a")).toBe("theguardian.com");
    expect(registrableDomain("news.mongabay.com")).toBe("mongabay.com");
    expect(registrableDomain("https://punchng.com.ng/x")).toBe("punchng.com.ng");
  });
  it("normalizes titles and drops trailing outlet names", () => {
    expect(normalizeTitle("Turtles Return to Bali Beach! - Good News Network")).toBe("turtles return to bali beach");
  });
  it("Jaccard >= 0.6 clusters near-duplicates, not different stories", () => {
    const a = "Rwanda plants 10 million trees in national restoration drive";
    const b = "Rwanda plants 10 million trees in a national restoration drive this year";
    const c = "Chile opens new marine reserve to protect blue whales";
    expect(jaccard(titleTokens(a), titleTokens(b))).toBeGreaterThanOrEqual(0.6);
    expect(isNearDuplicate(a, b)).toBe(true);
    expect(isNearDuplicate(a, c)).toBe(false);
    const items = [a, c, b].map((t, i) => ({ title: t, canonical: `https://x${i}.com/a` }));
    expect(cluster(items)).toEqual([[0, 2], [1]]);
  });
  it("clusters identical canonical URLs even with different titles", () => {
    const items = [
      { title: "One", canonical: "https://a.com/x" },
      { title: "Totally different", canonical: "https://a.com/x" },
    ];
    expect(cluster(items)).toEqual([[0, 1]]);
  });
});

describe("freshness", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  it("accepts stories from the last 7 days", () => {
    expect(freshnessReason("2026-12-20T08:00:00Z", now)).toBeNull();
    expect(freshnessReason("2026-12-15T12:00:00Z", now)).toBeNull();
  });
  it("rejects old, future, missing and garbage dates", () => {
    expect(freshnessReason("2026-12-10T00:00:00Z", now)).toMatch(/older than 7 days/);
    expect(freshnessReason("2026-12-25T00:00:00Z", now)).toMatch(/future/);
    expect(freshnessReason("", now)).toMatch(/no publish date/);
    expect(freshnessReason("yesterday-ish", now)).toMatch(/unparsable/);
  });
});

describe("rules-only fallback", () => {
  it("accepts curated headlines with a positive keyword and assigns a category", () => {
    const v = rulesJudge("Volunteers plant 5,000 mangroves along Kenya's coast");
    expect(v.pass).toBe(true);
    expect(v.category).toBe("kindness");
    expect(v.country).toBe("KE");
  });
  it("rejects negative or commercial headlines even with positive words", () => {
    expect(rulesJudge("Volunteers rescued after flood kills 12").pass).toBe(false);
    expect(rulesJudge("Solar panels 40% off in holiday sale").pass).toBe(false);
  });
  it("rejects headlines with no positive keyword", () => {
    expect(rulesJudge("Quarterly earnings beat expectations").pass).toBe(false);
  });
  it("default pass-it-on actions end with the poidh tagline", () => {
    expect(defaultPassItOn("environment").description).toMatch(/pics or it didn't happen$/);
  });
});

describe("LLM key detection", () => {
  it.each([
    ["vck_abc", "https://ai-gateway.vercel.sh/v1"],
    ["AIzaSyabc", "https://generativelanguage.googleapis.com/v1beta/openai"],
    ["sk-proj-abc", "https://api.openai.com/v1"],
    ["sk-or-v1-abc", "https://openrouter.ai/api/v1"],
    ["sk-ant-abc", null],
    ["github_pat_abc", null],
  ])("%s", (key, base) => {
    expect(describeKey(key).base).toBe(base);
    expect(describeKey(key).kind).not.toContain(key);
  });
});

describe("model ranking", () => {
  it("prefers the configured model, then small OpenAI models", () => {
    expect(rankModels(["openai/gpt-4o-mini", "openai/gpt-4.1-mini", "x/y"], "x/y")).toEqual(["x/y", "openai/gpt-4.1-mini", "openai/gpt-4o-mini"]);
    expect(rankModels(["gpt-4.1-mini"])).toEqual(["gpt-4.1-mini"]);
  });
  it("picks stable Gemini Flash models, newest first, never previews or image models", () => {
    const ids = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3.5-flash", "gemini-3-flash-preview", "gemini-2.5-flash-image", "gemini-2.5-pro", "gemini-flash-latest"];
    expect(rankModels(ids)).toEqual(["gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"]);
  });
});

describe("LLM verdict handling", () => {
  const base = {
    id: "a1", is_real_event: true, is_positive: true, manufactured: "none", category: "environment", country: "ke",
    summary: "Coastal communities restored mangroves.", confidence: 0.82,
    pass_it_on: { title: "Plant something local", description: "Plant a native shrub with a neighbor's permission" },
  };
  it("publishes only real, positive, unmanufactured, confident items", () => {
    const v = sanitizeVerdict(base)!;
    expect(v.country).toBe("KE");
    expect(v.pass_it_on.description).toBe("Plant a native shrub with a neighbor's permission. pics or it didn't happen");
    expect(verdictPasses(v)).toBeNull();
    expect(verdictPasses({ ...v, manufactured: "corporate_pr" })).toMatch(/manufactured/);
    expect(verdictPasses({ ...v, confidence: 0.69 })).toMatch(/low confidence/);
    expect(verdictPasses({ ...v, is_positive: false })).toMatch(/not positive/);
    expect(verdictPasses({ ...v, is_real_event: false })).toMatch(/not a real event/);
  });
  it("blanks unsafe pass-it-on actions (minors, money to strangers)", () => {
    const v = sanitizeVerdict({ ...base, pass_it_on: { title: "Help kids", description: "Send money to a family via Venmo" } })!;
    expect(v.pass_it_on.title).toBe("");
  });
  it("rejects malformed verdicts", () => {
    expect(sanitizeVerdict({ ...base, manufactured: "maybe" })).toBeNull();
    expect(sanitizeVerdict({ ...base, category: "sports" })).toBeNull();
  });
});

describe("primary sources", () => {
  it("detects .gov, .edu, doi and NGO links but not the outlet itself", () => {
    const html = `<a href="https://doi.org/10.1038/x">paper</a> <a href="https://www.nih.gov/news">nih</a>
      <a href="https://example.com/other">x</a> <a href="/local">l</a> <a href="https://www.unicef.org/press/1">u</a>
      <a href="https://data.gov.uk/dataset/abc">uk</a>`;
    const out = extractPrimarySources(html, "https://example.com/story");
    expect(out).toContain("https://doi.org/10.1038/x");
    expect(out).toContain("https://www.nih.gov/news");
    expect(out).toContain("https://www.unicef.org/press/1");
    expect(out).toContain("https://data.gov.uk/dataset/abc");
    expect(out.some((u) => u.includes("example.com"))).toBe(false);
    expect(isPrimaryHost("stanford.edu")).toBe(true);
    expect(isPrimaryHost("ox.ac.uk")).toBe(true);
    expect(isPrimaryHost("govtech.com")).toBe(false);
  });
});

describe("score, slug, edition", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  it("rewards corroboration, primary sources, tier and recency", () => {
    const a = score({ outlets: 3, primary: 1, tier: 3, publishedAt: "2026-12-21T10:00:00Z", now });
    const b = score({ outlets: 1, primary: 0, tier: 1, publishedAt: "2026-12-16T10:00:00Z", now });
    expect(a).toBeGreaterThan(b);
  });
  it("makes short, readable, stable slugs", () => {
    const s1 = makeSlug("Kenya's mangroves are coming back, thanks to villagers", "https://a.com/x", "env-ke");
    expect(s1).toMatch(/^kenyas-mangroves-are-coming-back-thanks-to-[0-9a-f]{5}$/);
    expect(makeSlug("Kenya's mangroves are coming back, thanks to villagers", "https://a.com/x", "env-ke")).toBe(s1);
    expect(makeSlug("قرية تزرع ألف شجرة", "https://b.com/y", "environment-eg")).toMatch(/^environment-eg-[0-9a-f]{5}$/);
  });
  it("builds a diverse 7-story edition", () => {
    const mk = (i: number, country: string, category: Story["category"], s: number) =>
      ({ slug: `s${i}`, country, category, score: s }) as Story;
    const pool = [
      mk(1, "US", "science", 10), mk(2, "US", "science", 9.9), mk(3, "US", "health", 9.8), mk(4, "GB", "science", 9.7),
      mk(5, "FR", "science", 9.6), mk(6, "KE", "animals", 5), mk(7, "NG", "community", 4), mk(8, "IN", "kindness", 3),
      mk(9, "AU", "environment", 2), mk(10, "BR", "innovation", 1),
    ];
    const { stories, relaxed } = buildEdition(pool);
    expect(stories).toHaveLength(7);
    expect(relaxed).toBe(false);
    const c = checkEdition(stories);
    expect(c.continents).toBeGreaterThanOrEqual(4);
    expect(c.categories).toBeGreaterThanOrEqual(3);
    expect(stories.filter((s) => s.country === "US")).toHaveLength(2);
  });
});

describe("daily editions don't repeat themselves", () => {
  const mk = (i: number, country: string, category: Story["category"], s: number) => ({ slug: `s${i}`, country, category, score: s }) as Story;
  const places = ["US", "GB", "KE", "IN", "BR", "AU", "CA", "FR"];
  const cats: Story["category"][] = ["science", "health", "kindness", "animals"];
  const pool = Array.from({ length: 24 }, (_, i) => mk(i, places[i % 8], cats[i % 4], 30 - i));
  it("uses only fresh stories when there are enough", () => {
    const first = buildEdition(pool).stories.map((s) => s.slug);
    const second = buildFreshEdition(pool, new Set(first));
    expect(second.relaxed).toBe(false);
    expect(second.stories.filter((s) => first.includes(s.slug))).toHaveLength(0);
  });
  it("lets repeats back in when fresh stories can't meet the rules", () => {
    const used = new Set(pool.slice(3).map((s) => s.slug));
    const e = buildFreshEdition(pool, used);
    expect(e.relaxed).toBe(false);
    expect(e.stories).toHaveLength(7);
  });
});

describe("localised feed dates", () => {
  it.each([
    ["21 Dic 2026 22:24:25 +0000", "2026-12-21T22:24:25.000Z"],
    ["21 Dez 2026 18:58:26 +0000", "2026-12-21T18:58:26.000Z"],
    ["22 Des 2026 01:01:50 +0000", "2026-12-22T01:01:50.000Z"],
    ["Mon, 21 Dec 2026 19:00:37 +0530", "2026-12-21T13:30:37.000Z"],
    ["2026-12-21T10:00:00Z", "2026-12-21T10:00:00.000Z"],
  ])("%s", (raw, iso) => {
    expect(new Date(englishMonths(raw)).toISOString()).toBe(iso);
  });
  it("applies to parsed items", () => {
    const [i] = parseFeed("<rss><channel><item><title>Hola</title><link>https://a.com/x</link><pubDate>03 Ene 2027 10:00:00 +0000</pubDate></item></channel></rss>");
    expect(Date.parse(i.date)).toBe(Date.parse("2027-01-03T10:00:00Z"));
  });
});

describe("sources", () => {
  it("cleans GDELT's spaced punctuation", () => {
    expect(cleanGdeltTitle("Nigeria : Firm Donates $6 . 16 Million , Three Aircraft")).toBe("Nigeria: Firm Donates $6.16 Million, Three Aircraft");
  });
  it("rotates 8 distinct countries, biased to quiet ones", () => {
    const picks = pickCountries(3, { US: 50, GB: 40 });
    expect(new Set(picks.map((p) => p.iso)).size).toBe(8);
    let quiet = 0;
    for (let r = 0; r < 20; r++) quiet += pickCountries(r, {}).filter((c) => c.quiet).length;
    expect(quiet / 160).toBeGreaterThan(0.6);
  });
  it("keeps every GDELT query under the length limit without losing a country", () => {
    for (let r = 0; r < 200; r++) {
      const picks = pickCountries(r, {});
      const groups = groupCountries(picks);
      expect(groups.flat()).toEqual(picks);
      for (const g of groups) expect(gdeltQuery(g).length).toBeLessThanOrEqual(MAX_QUERY);
    }
  });
  it("classifies poidh kindness bounties by keyword", () => {
    expect(keywordKind("Clean a local green space", "pick up litter in a park")).toBe(true);
    expect(keywordKind("Random Act of Kindness - IRL Photo Bounty", "")).toBe(true);
    expect(keywordKind("Best poidh Meme", "make a meme")).toBe(false);
    expect(keywordKind("Build a Christmas theme", "snowflakes")).toBe(false);
  });
  it("resolves ipfs:// and ar:// token URIs", () => {
    expect(resolveUri("ipfs://bafy123/1.json")).toBe("https://ipfs.io/ipfs/bafy123/1.json");
    expect(resolveUri("ar://abc")).toBe("https://arweave.net/abc");
  });
  it("only accepts public http(s) submission URLs", () => {
    expect(safePublicUrl("https://example.org/a")).toBe("https://example.org/a");
    for (const u of ["http://localhost:3000", "http://127.0.0.1/x", "file:///etc/passwd", "https://user:pw@x.com", "javascript:alert(1)"]) {
      expect(safePublicUrl(u)).toBeNull();
    }
  });
  it("reads title, site and date from page meta", () => {
    const i = pageInfo(`<meta property="og:title" content="Town &amp; gown plant trees"><meta property="og:site_name" content="Local News">
      <meta property="article:published_time" content="2026-12-20T09:00:00Z"><title>x</title>`);
    expect(i).toMatchObject({ title: "Town & gown plant trees", site: "Local News", publishedAt: "2026-12-20T09:00:00.000Z" });
  });
});

describe("rules-only fallback is conservative", () => {
  it.each([
    "Host gifts, decoded: gifts to bring and gifts to ditch this season",
    "Rising seas are quietly swallowing thousands of acres of American farmland",
    "The Philippines is planning more than 80 offshore wind farms. Fishers are alarmed",
    "Scientists may have found a way to stop Parkinson's in its tracks",
    "Why do some people develop an irregular heartbeat 40 years too early?",
    "Good News in History, December 20",
    "Mesoamerican Reef hits record low as coral cover falls by nearly half",
    "Antibiotic use from childhood linked to higher odds of IBS in young adulthood",
    "Your Positive Weekly Horoscope: 'Free Will Astrology' by Rob Brezsny",
  ])("refuses %s", (t) => {
    expect(rulesJudge(t).pass).toBe(false);
  });
  it.each([
    "Tiny Colorado shrew is the first new US land mammal named in 88 years",
    "Critically-Endangered Crocodile Reintroduction Celebrated as 'Miracle on the Orinoco'",
    "Non-Verbal Autistic Man Recycles 1 Million Cans and Bottles, Raising $32K for Charity",
  ])("accepts %s", (t) => {
    expect(rulesJudge(t).pass).toBe(true);
  });
});

describe("country detection", () => {
  it.each([
    ["Solar Panels Power Ohio Water Treatment Plant", "US"],
    ["Prague shoppers snap up imperfect Christmas trees", "CZ"],
    ["Afro-Brazilian sacred groves can help cities", "BR"],
    ["How a Galápagos flycatcher is winning", "EC"],
    ["The Traveling Museum of Palestinian Nature", "PS"],
    ["Papua New Guinea protects a reef", "PG"],
    ["A gift for all of us this winter", null],
    ["Nigerian students build a clinic", "NG"],
    ["Corridor connects Belgium-Sized Area of Jaguar Habitat", null],
  ])("%s -> %s", (t, iso) => {
    expect(findCountryInText(t)).toBe(iso);
  });
});

describe("provisional verdicts", () => {
  it("re-checks rules and lite verdicts only when a stronger model is running", () => {
    expect(isProvisional("rules", "gemini-3.5-flash-lite")).toBe(true);
    expect(isProvisional("llm:gemini-3.5-flash-lite", "gemini-3.8-flash")).toBe(true);
    expect(isProvisional("llm:gemini-3.5-flash-lite", "gemini-3.5-flash-lite")).toBe(false);
    expect(isProvisional("llm:gemini-3.8-flash", "gemini-3.8-flash")).toBe(false);
  });
});

describe("judge resilience", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("moves past overloaded and out-of-quota models and loses no batch", async () => {
    vi.useFakeTimers();
    vi.stubEnv("LLM_API_KEY", "AIzaTest");
    vi.stubEnv("LLM_BASE_URL", "");
    vi.stubEnv("GITHUB_TOKEN", "");
    vi.stubEnv("MODEL", "");
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (String(url).endsWith("/models")) return Response.json({ data: ["3.8-flash", "3.7-flash", "3.5-flash-lite"].map((m) => ({ id: `models/gemini-${m}` })) });
      const body = JSON.parse(String(init!.body));
      if (body.model === "gemini-3.8-flash") return new Response("overloaded", { status: 503 });
      if (body.model === "gemini-3.7-flash") return new Response("Quota exceeded: GenerateRequestsPerDay", { status: 429 });
      const items = JSON.parse(body.messages[1].content).map((i: { id: string }) => ({
        id: i.id, is_real_event: true, is_positive: true, manufactured: "none", category: "science", country: null,
        summary: "ok", confidence: 0.9, pass_it_on: { title: "t", description: "d" },
      }));
      return Response.json({ choices: [{ message: { content: JSON.stringify({ items }) } }] });
    });
    const run = (async () => {
      const judge = (await createJudge())!;
      const input = Array.from({ length: 20 }, (_, i) => ({ id: `i${i}`, title: "t", source: "s", domain: "d", publishedAt: "2026-12-21T00:00:00Z", snippet: "" }));
      return judge.judge(input);
    })();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    const out = await run;
    expect(out.size).toBe(20);
    expect(out.get("i0")!.model).toBe("gemini-3.5-flash-lite");
  });
});
