export const MAX_AGE_DAYS = 7;

/** Fresh = parsable date, not more than a day in the future, and within the last 7 days. */
export function freshnessReason(publishedAt: string | undefined, now = new Date(), days = MAX_AGE_DAYS): string | null {
  if (!publishedAt) return "stale: no publish date";
  const t = Date.parse(publishedAt);
  if (Number.isNaN(t)) return "stale: unparsable publish date";
  if (t > now.getTime() + 86_400_000) return "stale: publish date in the future";
  if (now.getTime() - t > days * 86_400_000) return `stale: older than ${days} days`;
  return null;
}
