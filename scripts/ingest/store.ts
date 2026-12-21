import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import type { Story, State } from "../../lib/types";
import { LAUNCH_DATE } from "../../lib/site";

export const DATA = path.join(process.cwd(), "data");

export function readJson<T>(rel: string, fallback: T): T {
  const p = path.join(DATA, rel);
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as T;
  } catch {
    return fallback;
  }
}

/** Write JSON only when the content actually changed (keeps git diffs and redeploys honest). */
export function writeJson(rel: string, value: unknown) {
  const p = path.join(DATA, rel);
  mkdirSync(path.dirname(p), { recursive: true });
  const next = `${JSON.stringify(value, null, 1)}\n`;
  if (existsSync(p) && readFileSync(p, "utf8") === next) return;
  writeFileSync(p, next);
}

export function listDaily(dir: string): string[] {
  const p = path.join(DATA, dir);
  if (!existsSync(p)) return [];
  return readdirSync(p).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
}

export const defaultState = (): State => ({
  launch: LAUNCH_DATE,
  poidhNextBountyId: 0,
  poidhKnownKindness: [],
  poidhNotKindness: [],
  lastEditionDate: null,
  gdeltRound: 0,
  seen: {},
  lastRun: null,
});

export const hash = (s: string, n = 10) => createHash("sha1").update(s).digest("hex").slice(0, n);

export function makeSlug(title: string, canonical: string, fallback: string): string {
  const words = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  // non-Latin headlines transliterate to almost nothing: use category/country instead
  const base = words.join(" ").length >= 12 ? words.slice(0, 7).join("-").slice(0, 60).replace(/-+$/, "") : fallback;
  return `${base}-${hash(canonical, 5)}`;
}

export function day(d: Date | string = new Date()): string {
  return (typeof d === "string" ? d : d.toISOString()).slice(0, 10);
}

export function storiesByDay(): Map<string, Story[]> {
  const m = new Map<string, Story[]>();
  for (const f of listDaily("stories")) m.set(f.slice(0, 10), readJson<Story[]>(`stories/${f}`, []));
  return m;
}
