import { getRejected } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { longDate } from "@/components/format";

export const metadata = pageMeta({
  title: "What we kept out today",
  description: "Every headline the Prighy gate rejected today, and why: clickbait, PR wires, stale news, manufactured positivity and more.",
  path: "/filtered",
  fcImage: "/og/p/filtered/fc.png",
  button: "See what we kept out",
});

function group(reason: string): string {
  return reason.split(":")[0].trim();
}

const GROUP_LABELS: Record<string, string> = {
  editor: "Removed on review",
  bait: "Clickbait headline",
  blocklist: "PR wire or content farm",
  stale: "Too old or undated",
  judge: "Failed the editor (LLM judge)",
  rules: "Failed the rules-only judge",
  "dead link": "Dead link",
};

export default function Filtered() {
  const { date, items } = getRejected();
  const byReason = new Map<string, number>();
  for (const r of items) byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + 1);
  const byGroup = new Map<string, number>();
  for (const r of items) byGroup.set(group(r.reason), (byGroup.get(group(r.reason)) ?? 0) + 1);
  const reasons = [...byReason.entries()].sort((a, b) => b[1] - a[1]);
  const groups = [...byGroup.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...reasons.map(([, n]) => n));

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8">
      <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">{longDate(date)} · UTC</p>
      <h1 className="mt-2 font-serif text-4xl font-bold sm:text-5xl">What we kept out today</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-2">
        Good news is easy to fake. Every candidate goes through the same fail-closed gate; these {items.length} headlines didn&apos;t make it. We
        show the headline, the outlet and the reason, nothing else.
      </p>

      {groups.length > 0 && (
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {groups.map(([g, n]) => (
            <li key={g} className="rounded-2xl border border-rule bg-card p-4">
              <p className="font-serif text-3xl font-semibold tabular-nums">{n}</p>
              <p className="mt-1 text-sm text-ink-2">{GROUP_LABELS[g] ?? g}</p>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="reasons" className="mt-10">
        <h2 id="reasons" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">By reason</h2>
        <ul className="mt-4 space-y-2">
          {reasons.map(([reason, n]) => (
            <li key={reason} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
              <div>
                <p>{reason}</p>
                <div className="mt-1 h-2 rounded-full bg-paper-2">
                  <div className="h-2 rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} />
                </div>
              </div>
              <span className="font-semibold tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="list" className="mt-10">
        <h2 id="list" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Every rejection</h2>
        {items.length === 0 ? (
          <p className="mt-4 text-muted">Nothing rejected yet today.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Headline</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Outlet</th>
                  <th scope="col" className="py-2 font-medium">Why</th>
                </tr>
              </thead>
              <tbody>
                {[...items].reverse().slice(0, 400).map((r, i) => (
                  <tr key={i} className="border-t border-rule align-top">
                    <td className="py-2 pr-3">{r.title}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-ink-2">{r.domain}</td>
                    <td className="py-2 text-ink-2">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
