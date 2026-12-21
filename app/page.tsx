import Link from "next/link";
import { EditionCard } from "@/components/StoryCard";
import { FeedWithFilters } from "@/components/FeedWithFilters";
import { NewSinceLastVisit } from "@/components/NewSinceLastVisit";
import { ProvenStrip } from "@/components/ProvenStrip";
import { longDate } from "@/components/format";
import { CONTINENT_NAMES, continentOf } from "@/lib/countries";
import { getEdition, getIndex, getPoidh, getState } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import type { CardStory, Story } from "@/lib/types";

export const metadata = pageMeta({ path: "/", fcImage: "/og/p/home/fc.png", button: "Read today's good news" });

/** Only what a card shows crosses to the browser. */
const toCard = (s: Story): CardStory => ({
  slug: s.slug,
  title: s.title,
  source: s.source,
  publishedAt: s.publishedAt,
  country: s.country,
  category: s.category,
  summary: s.summary,
  origin: s.origin,
  receipts: { outlets: s.receipts.outlets, primarySources: s.receipts.primarySources.slice(0, 1) },
});

export default function Home() {
  const ed = getEdition();
  const index = getIndex();
  const poidh = getPoidh();
  const state = getState();
  const editionSlugs = new Set(ed?.edition.slugs ?? []);
  const latest = index.filter((s) => !editionSlugs.has(s.slug));
  const continents = new Set((ed?.stories ?? []).map((s) => continentOf(s.country)).filter(Boolean));
  const countries = new Set(index.map((s) => s.country).filter(Boolean));

  return (
    <div className="snap-home">
      {/* Masthead */}
      <section className="mx-auto flex max-w-6xl flex-col justify-center px-4 pt-6 pb-2 [scroll-snap-align:start] md:pt-10">
        <div className="rule-double pt-4 text-center">
          <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">
            {ed ? `No. ${ed.edition.number} · ${longDate(ed.edition.date)}` : "First edition coming soon"}
          </p>
          <h1 className="mt-3 font-serif text-5xl leading-none font-bold tracking-tight text-balance sm:text-7xl">Prighy</h1>
          <p className="mx-auto mt-4 max-w-xl font-serif text-lg text-ink-2 italic sm:text-xl">
            Only good things happening in the world. Every story is real, recent, linked to its source, and comes with receipts.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
            <NewSinceLastVisit seenAt={index.slice(0, 200).map((s) => s.firstSeenAt)} />
            <span>
              {index.length} stories · {countries.size} countries
              {state?.lastRun ? ` · refreshed ${new Date(state.lastRun.at).toISOString().slice(11, 16)} UTC` : ""}
            </span>
          </div>
        </div>
        <div className="mt-6 border-y border-rule py-3 text-center md:hidden">
          <p className="text-sm font-medium">Today&apos;s edition: {ed?.stories.length ?? 0} stories. Swipe up ↑</p>
        </div>
      </section>

      {/* Morning edition */}
      {ed && ed.stories.length > 0 && (
        <section aria-labelledby="edition" className="mx-auto max-w-6xl md:px-4">
          <div className="hidden items-end justify-between border-b border-rule pb-2 md:flex">
            <h2 id="edition" className="font-serif text-2xl font-semibold">
              The morning edition
            </h2>
            <p className="text-sm text-muted">
              {ed.stories.length} stories from {continents.size} continents: {[...continents].map((c) => CONTINENT_NAMES[c!]).join(", ")}
            </p>
          </div>
          <h2 className="sr-only md:hidden">The morning edition</h2>
          <ol className="md:mt-5 md:grid md:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {ed.stories.map((s, i) => (
              <li key={s.slug} className={i === 0 ? "lg:col-span-2 lg:row-span-1" : ""}>
                <EditionCard story={s} n={i + 1} total={ed.stories.length} />
              </li>
            ))}
            <li className="hidden md:block">
              <div className="flex h-full flex-col justify-center rounded-3xl border border-dashed border-rule p-6">
                <p className="font-serif text-xl font-semibold">How this edition was chosen</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  Built at the first refresh after midnight UTC from the highest-scoring stories: at least 4 continents, no more than 2 from any one,
                  and at least 3 kinds of good. Scores reward corroboration, primary sources and recency.
                </p>
                <Link href="/about" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline hover:text-accent">
                  Read the rules →
                </Link>
              </div>
            </li>
          </ol>
        </section>
      )}

      {/* Latest feed */}
      <section aria-labelledby="latest" className="snap-card mx-auto mt-10 max-w-6xl px-4 md:min-h-0">
        <div className="flex items-end justify-between border-b border-rule pb-2">
          <h2 id="latest" className="font-serif text-2xl font-semibold">
            Latest good news
          </h2>
          <Link href="/world" className="inline-flex min-h-11 items-center text-sm font-medium underline hover:text-accent">
            Explore the map →
          </Link>
        </div>
        <div className="mt-4">
          {latest.length ? <FeedWithFilters stories={latest.slice(0, 72).map(toCard)} /> : <p className="text-muted">The first stories arrive with the next hourly refresh.</p>}
        </div>
      </section>

      <ProvenStrip claims={poidh.claims} />
    </div>
  );
}
