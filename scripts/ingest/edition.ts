import { continentOf } from "../../lib/countries";
import type { Story } from "../../lib/types";

export const EDITION_SIZE = 7;
const MAX_PER_CONTINENT = 2;
const MIN_CONTINENTS = 4;
const MIN_CATEGORIES = 3;

const cont = (s: Story) => continentOf(s.country) ?? "GLOBAL";

export function checkEdition(picked: Story[]) {
  const continents = new Set(picked.map((s) => continentOf(s.country)).filter(Boolean));
  const categories = new Set(picked.map((s) => s.category));
  const perCont = new Map<string, number>();
  for (const s of picked) perCont.set(cont(s), (perCont.get(cont(s)) ?? 0) + 1);
  const maxPer = Math.max(0, ...[...perCont.entries()].filter(([k]) => k !== "GLOBAL").map(([, v]) => v));
  return {
    ok: picked.length === EDITION_SIZE && continents.size >= MIN_CONTINENTS && categories.size >= MIN_CATEGORIES && maxPer <= MAX_PER_CONTINENT,
    continents: continents.size,
    categories: categories.size,
  };
}

/**
 * 7 stories, >= 4 continents, <= 2 per continent, >= 3 categories, highest scores win.
 * Greedy: best story per continent first (up to 4 continents), then fill by score under the caps,
 * then swap in new categories if needed. Falls back to relaxed rules when the pool is too thin.
 */
export function buildEdition(pool: Story[]): { stories: Story[]; relaxed: boolean } {
  const sorted = [...pool].sort((a, b) => b.score - a.score);
  const picked: Story[] = [];
  const count = (c: string) => picked.filter((s) => cont(s) === c).length;
  const canAdd = (s: Story) => !picked.includes(s) && (cont(s) === "GLOBAL" ? count("GLOBAL") < 1 : count(cont(s)) < MAX_PER_CONTINENT);

  // 1. best story of each continent, highest first, until 4 continents
  const bestPerContinent = new Map<string, Story>();
  for (const s of sorted) if (cont(s) !== "GLOBAL" && !bestPerContinent.has(cont(s))) bestPerContinent.set(cont(s), s);
  for (const s of [...bestPerContinent.values()].slice(0, MIN_CONTINENTS)) picked.push(s);

  // 2. ensure categories: prefer stories that add a new category
  for (const s of sorted) {
    if (picked.length >= EDITION_SIZE || new Set(picked.map((p) => p.category)).size >= MIN_CATEGORIES) break;
    if (canAdd(s) && !picked.some((p) => p.category === s.category)) picked.push(s);
  }

  // 3. fill by score
  for (const s of sorted) {
    if (picked.length >= EDITION_SIZE) break;
    if (canAdd(s)) picked.push(s);
  }

  let relaxed = !checkEdition(picked).ok;
  // 4. thin pool: fill with anything left, highest score first
  for (const s of sorted) {
    if (picked.length >= EDITION_SIZE) break;
    if (!picked.includes(s)) {
      picked.push(s);
      relaxed = true;
    }
  }
  return { stories: picked.sort((a, b) => b.score - a.score), relaxed };
}

/**
 * Today's paper from stories that weren't in a recent edition. When fresh stories alone can't satisfy the
 * diversity rules, repeats are allowed back in one at a time, best first, until they do.
 */
export function buildFreshEdition(pool: Story[], recentlyUsed: Set<string>): { stories: Story[]; relaxed: boolean } {
  const fresh = pool.filter((s) => !recentlyUsed.has(s.slug));
  const repeats = pool.filter((s) => recentlyUsed.has(s.slug)).sort((a, b) => b.score - a.score);
  for (let n = 0; n <= repeats.length; n++) {
    const allowed = [...fresh, ...repeats.slice(0, n)];
    const built = buildEdition(allowed);
    if (!built.relaxed) return built;
  }
  return buildEdition(pool);
}
