import { readFileSync } from "node:fs";
import path from "node:path";
import { XMLParser } from "fast-xml-parser";
import { fetchText, stripTags, decodeEntities, pool } from "../http";
import { canonicalUrl, registrableDomain } from "../gate/url";
import { log } from "../log";
import type { Candidate } from "../types";

export interface Feed {
  name: string;
  url: string;
  tier: number;
}

export function loadFeeds(file = path.join(process.cwd(), "config/feeds.json")): Feed[] {
  return (JSON.parse(readFileSync(file, "utf8")) as { feeds: Feed[] }).feeds.map(({ name, url, tier }) => ({ name, url, tier }));
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", cdataPropName: "#cdata" });

function text(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return text(o["#cdata"] ?? o["#text"] ?? o["@href"] ?? "");
  }
  return "";
}

function link(v: unknown): string {
  if (Array.isArray(v)) {
    const alt = v.find((l) => typeof l === "object" && l && ((l as Record<string, string>)["@rel"] ?? "alternate") === "alternate");
    return link(alt ?? v[0]);
  }
  if (v && typeof v === "object") return text((v as Record<string, unknown>)["@href"] ?? v);
  return text(v);
}

// Spanish, Portuguese and Indonesian month abbreviations that differ from English
const MONTHS: Record<string, string> = {
  ene: "Jan", fev: "Feb", abr: "Apr", mai: "May", mei: "May", ago: "Aug", agu: "Aug", set: "Sep", out: "Oct", okt: "Oct", dic: "Dec", dez: "Dec", des: "Dec",
};

/** Some feeds localise pubDate ("21 Dic 2026"), which Date.parse can't read. */
export function englishMonths(date: string): string {
  return date.replace(/^(?:\p{L}+,\s*)?(\d{1,2}) (\p{L}{3})\p{L}* (\d{4})/u, (_, d, m, y) => `${d} ${MONTHS[m.toLowerCase()] ?? m} ${y}`);
}

/** Parse RSS 2.0, RSS 1.0 (RDF) or Atom into raw items. */
export function parseFeed(xml: string): { title: string; url: string; date: string; snippet: string }[] {
  const doc = parser.parse(xml);
  const channel = doc.rss?.channel ?? doc["rdf:RDF"] ?? doc.feed;
  if (!channel) throw new Error("not an RSS/Atom document");
  const raw = channel.item ?? channel.entry ?? doc["rdf:RDF"]?.item ?? [];
  const items = Array.isArray(raw) ? raw : [raw];
  return items
    .map((it: Record<string, unknown>) => ({
      title: decodeEntities(stripTags(text(it.title))),
      url: link(it.link ?? it.guid).trim(),
      date: englishMonths(text(it.pubDate ?? it.published ?? it.updated ?? it["dc:date"] ?? it.date)),
      snippet: stripTags(text(it.description ?? it.summary ?? it["content:encoded"] ?? it.content)).slice(0, 500),
    }))
    .filter((i) => i.title && /^https?:\/\//.test(i.url));
}

export async function fetchFeed(feed: Feed): Promise<Candidate[]> {
  const { status, text: body } = await fetchText(feed.url, 15_000, "application/rss+xml, application/atom+xml, application/xml, text/xml");
  if (status >= 400) throw new Error(`HTTP ${status}`);
  return parseFeed(body).map((i) => {
    const d = Date.parse(i.date);
    return {
      title: i.title,
      url: i.url,
      canonical: canonicalUrl(i.url),
      source: feed.name,
      domain: registrableDomain(i.url),
      publishedAt: Number.isNaN(d) ? "" : new Date(d).toISOString(),
      snippet: i.snippet,
      origin: "rss" as const,
      tier: feed.tier,
    };
  });
}

export async function fetchAllFeeds(feeds: Feed[]): Promise<{ items: Candidate[]; failed: string[]; counts: Record<string, number> }> {
  const failed: string[] = [];
  const counts: Record<string, number> = {};
  const results = await pool(feeds, 4, async (f) => {
    try {
      const items = await fetchFeed(f);
      counts[f.name] = items.length;
      log(`rss: ${f.name}: ${items.length} items`);
      return items;
    } catch (e) {
      failed.push(`${f.name} (${f.url}): ${(e as Error).message}`);
      log(`rss: DROPPED ${f.name} ${f.url}: ${(e as Error).message}`);
      return [];
    }
  });
  return { items: results.flat(), failed, counts };
}
