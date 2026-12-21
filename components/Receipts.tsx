import type { CardStory, Story } from "@/lib/types";

export function receiptsLine(s: CardStory): string {
  const parts = [`${s.receipts.outlets} ${s.receipts.outlets === 1 ? "outlet" : "outlets"}`];
  if (s.receipts.primarySources.length) parts.push("primary source");
  if (s.origin === "community") parts.push("community");
  return parts.join(" · ");
}

export function ReceiptsBadge({ story }: { story: CardStory }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-card px-2.5 py-1 text-xs font-medium text-ink-2">
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      {receiptsLine(story)}
    </span>
  );
}

const CHECK_LABELS: Record<string, string> = {
  dedupe: "Not a duplicate",
  blocklist: "Not a PR wire or content farm",
  bait: "Headline isn't clickbait",
  freshness: "Published in the last 7 days",
  "llm-judge": "Judged real, positive, not manufactured",
  "rules-judge": "Curated outlet + positive keywords (rules judge)",
  "link-alive": "Source link is live",
  "primary-source": "Links to a primary source",
  corroborated: "Reported by more than one outlet",
};

export function ReceiptsPanel({ story }: { story: Story }) {
  const r = story.receipts;
  return (
    <section aria-labelledby="receipts" className="rounded-2xl border border-rule bg-card p-5">
      <h2 id="receipts" className="font-serif text-xl font-semibold">Receipts</h2>
      <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted">Outlets</dt>
          <dd className="mt-0.5 font-serif text-2xl font-semibold">{r.outlets}</dd>
        </div>
        <div>
          <dt className="text-muted">Primary sources</dt>
          <dd className="mt-0.5 font-serif text-2xl font-semibold">{r.primarySources.length}</dd>
        </div>
        <div>
          <dt className="text-muted">Judge</dt>
          <dd className="mt-1 break-words font-medium">{r.judge === "rules" ? "Rules only" : r.judge.replace(/^llm:/, "")}</dd>
        </div>
        <div>
          <dt className="text-muted">Confidence</dt>
          <dd className="mt-0.5 font-serif text-2xl font-semibold">{Math.round(r.confidence * 100)}%</dd>
        </div>
      </dl>
      <h3 className="mt-5 text-sm font-semibold">Checks passed</h3>
      <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
        {r.checks.map((c) => (
          <li key={c} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-0.5 text-good">✓</span>
            {CHECK_LABELS[c] ?? c}
          </li>
        ))}
      </ul>
      {(story.outlets.length > 1 || r.primarySources.length > 0) && (
        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          {story.outlets.length > 1 && (
            <div>
              <h3 className="font-semibold">Also reported by</h3>
              <ul className="mt-1.5 space-y-1">
                {story.outlets.filter((o) => o.url !== story.url).map((o) => (
                  <li key={o.url}>
                    <a href={o.url} rel="noopener nofollow" className="underline hover:text-accent">{o.source}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.primarySources.length > 0 && (
            <div>
              <h3 className="font-semibold">Primary sources linked</h3>
              <ul className="mt-1.5 space-y-1">
                {r.primarySources.map((u) => (
                  <li key={u} className="truncate">
                    <a href={u} rel="noopener nofollow" className="underline hover:text-accent">{u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
