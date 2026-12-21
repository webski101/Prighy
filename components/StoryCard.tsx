import Link from "next/link";
import { CATEGORY_STYLES } from "@/lib/categories";
import { countryName, flag } from "@/lib/countries";
import type { CardStory } from "@/lib/types";
import { CategoryIcon, CategoryPill } from "./CategoryIcon";
import { ReceiptsBadge } from "./Receipts";
import { fmtDate } from "./format";

/** Generated card visual: category tint + icon + flag. Never publisher images. */
function tintStyle(s: CardStory): React.CSSProperties {
  const c = CATEGORY_STYLES[s.category];
  return { background: `light-dark(${c.tint}, ${c.tintDark})` };
}

export function StoryCard({ story, priority = false }: { story: CardStory; priority?: boolean }) {
  return (
    <article className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-rule bg-card transition-shadow hover:shadow-md ${priority ? "" : ""}`}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3" style={tintStyle(story)}>
        <CategoryPill category={story.category} />
        <span className="text-sm text-ink-2">
          <span aria-hidden="true">{flag(story.country)} </span>
          {countryName(story.country)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-serif text-lg leading-snug font-semibold text-balance">
          <Link href={`/s/${story.slug}`} className="after:absolute after:inset-0 hover:text-accent">
            {story.title}
          </Link>
        </h3>
        <p className="clamp-3 text-sm leading-relaxed text-ink-2">{story.summary}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-2 text-xs text-muted">
          <span className="font-medium text-ink-2">{story.source}</span>
          <time dateTime={story.publishedAt}>{fmtDate(story.publishedAt)}</time>
          <ReceiptsBadge story={story} />
        </div>
      </div>
    </article>
  );
}

export function EditionCard({ story, n, total }: { story: CardStory; n: number; total: number }) {
  const c = CATEGORY_STYLES[story.category];
  return (
    <article className="snap-card fade-up flex flex-col px-4 py-6 md:min-h-0 md:p-0">
      <div className="relative flex flex-1 flex-col overflow-hidden rounded-3xl border border-rule bg-card shadow-sm">
        <div className="relative flex min-h-[20svh] flex-col justify-between p-5 md:min-h-44" style={tintStyle(story)}>
          <div className="flex items-start justify-between">
            <CategoryPill category={story.category} />
            <span className="font-serif text-sm text-ink-2 tabular-nums">
              {n} / {total}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-5xl leading-none md:text-4xl" role="img" aria-label={countryName(story.country)}>
              {flag(story.country)}
            </span>
            <span style={{ color: c.color }} className="opacity-25">
              <CategoryIcon category={story.category} size={96} />
            </span>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">
            {countryName(story.country)} · {story.source} · <time dateTime={story.publishedAt}>{fmtDate(story.publishedAt)}</time>
          </p>
          <h3 className="font-serif text-2xl leading-tight font-semibold text-balance md:text-xl">
            <Link href={`/s/${story.slug}`} className="after:absolute after:inset-0 hover:text-accent">
              {story.title}
            </Link>
          </h3>
          <p className="leading-relaxed text-ink-2">{story.summary}</p>
          <div className="mt-auto pt-2">
            <ReceiptsBadge story={story} />
          </div>
        </div>
      </div>
    </article>
  );
}
