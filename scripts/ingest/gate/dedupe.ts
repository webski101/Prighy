const STOP = new Set(
  "a an the and or but of in on at to for from by with as is are was were be been it its this that these those after over into new how why what who has have had will can after about than more most just".split(" "),
);

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "") // trailing " - Outlet Name"
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleTokens(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(" ")
      .filter((t) => t.length > 2 && !STOP.has(t)),
  );
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

export const NEAR_DUP = 0.6;

export function isNearDuplicate(a: string, b: string): boolean {
  if (normalizeTitle(a) === normalizeTitle(b)) return true;
  return jaccard(titleTokens(a), titleTokens(b)) >= NEAR_DUP;
}

/**
 * Cluster items: same canonical URL, same normalized title, or title-token Jaccard >= 0.6.
 * Returns clusters as arrays of indices (union-find), order-preserving.
 */
export function cluster<T extends { canonical: string; title: string }>(items: T[]): number[][] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  const tokens = items.map((it) => titleTokens(it.title));
  const norms = items.map((it) => normalizeTitle(it.title));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (
        items[i].canonical === items[j].canonical ||
        (norms[i] && norms[i] === norms[j]) ||
        jaccard(tokens[i], tokens[j]) >= NEAR_DUP
      )
        union(i, j);
    }
  }
  const groups = new Map<number, number[]>();
  items.forEach((_, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(i);
  });
  return [...groups.values()];
}
