export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}

export function longDate(isoDate: string): string {
  return fmtDate(`${isoDate.slice(0, 10)}T12:00:00Z`, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
