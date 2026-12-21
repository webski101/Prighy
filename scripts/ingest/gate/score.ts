/**
 * Score = corroboration + primary source + source tier + recency.
 * corroboration: distinct outlets (capped at 5); primary: +2 if any primary source;
 * tier: 1..3; recency: 0..3, linear over 7 days.
 */
export function score(opts: { outlets: number; primary: number; tier: number; publishedAt: string; now?: Date }): number {
  const now = opts.now ?? new Date();
  const ageDays = Math.max(0, (now.getTime() - Date.parse(opts.publishedAt)) / 86_400_000);
  const recency = Math.max(0, 3 * (1 - ageDays / 7));
  const s = Math.min(opts.outlets, 5) + (opts.primary > 0 ? 2 : 0) + opts.tier + recency;
  return Math.round(s * 100) / 100;
}
