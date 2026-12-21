import "server-only";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Edition, PoidhData, Rejection, State, Story } from "./types";

const DATA = path.join(process.cwd(), "data");

function read<T>(rel: string, fallback: T): T {
  const p = path.join(DATA, rel);
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function daily(dir: string): string[] {
  const p = path.join(DATA, dir);
  if (!existsSync(p)) return [];
  return readdirSync(p)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
}

let indexCache: Story[] | null = null;
export function getIndex(): Story[] {
  return (indexCache ??= read<Story[]>("index.json", []));
}

let allCache: Map<string, Story> | null = null;
/** Every story ever published (daily files), newest data wins. */
export function getAllStories(): Map<string, Story> {
  if (allCache) return allCache;
  const m = new Map<string, Story>();
  for (const f of daily("stories")) for (const s of read<Story[]>(`stories/${f}`, [])) m.set(s.slug, s);
  for (const s of getIndex()) m.set(s.slug, s);
  return (allCache = m);
}

export function getStory(slug: string): Story | null {
  return getAllStories().get(slug) ?? null;
}

/** Slugs to prerender: the index plus anything from the last 60 days. Older ones render on demand. */
export function staticStorySlugs(): string[] {
  const cutoff = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const out = new Set(getIndex().map((s) => s.slug));
  for (const s of getAllStories().values()) if (s.firstSeenAt >= cutoff) out.add(s.slug);
  return [...out];
}

export function getEdition(): { edition: Edition; stories: Story[] } | null {
  const files = daily("editions");
  if (!files.length) return null;
  const edition = read<Edition | null>(`editions/${files.at(-1)}`, null);
  if (!edition) return null;
  const all = getAllStories();
  return { edition, stories: edition.slugs.map((s) => all.get(s)).filter((s): s is Story => !!s) };
}

export function getRejected(): { date: string; items: Rejection[] } {
  const files = daily("rejected");
  if (!files.length) return { date: new Date().toISOString().slice(0, 10), items: [] };
  const f = files.at(-1)!;
  return { date: f.slice(0, 10), items: read<Rejection[]>(`rejected/${f}`, []) };
}

export function getPoidh(): PoidhData {
  return read<PoidhData>("poidh.json", { updatedAt: "", minBountyAmountWei: null, claims: [], open: [] });
}

export function getCountryCounts(): Record<string, number> {
  return read<{ counts: Record<string, number> }>("countries.json", { counts: {} }).counts;
}

export function getState(): State | null {
  return read<State | null>("state.json", null);
}

export function storiesForCountry(iso: string): Story[] {
  return [...getAllStories().values()].filter((s) => s.country === iso).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function countriesWithStories(): string[] {
  const set = new Set<string>();
  for (const s of getAllStories().values()) if (s.country) set.add(s.country);
  return [...set];
}
