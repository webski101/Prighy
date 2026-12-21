import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryIcon, CategoryPill } from "@/components/CategoryIcon";
import { ReceiptsPanel, receiptsLine } from "@/components/Receipts";
import { ShareButtons } from "@/components/ShareButtons";
import { PassItOnButton } from "@/components/PassItOnButton";
import { StoryCard } from "@/components/StoryCard";
import { fmtDate } from "@/components/format";
import { CATEGORY_STYLES } from "@/lib/categories";
import { countryName, flag } from "@/lib/countries";
import { getAllStories, getStory, staticStorySlugs } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = true;

export function generateStaticParams() {
  return staticStorySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = getStory(slug);
  if (!s) return { title: "Story not found · Prighy" };
  return pageMeta({
    title: s.title,
    description: `${s.summary} (${s.source}, ${countryName(s.country)} · ${receiptsLine(s)})`,
    path: `/s/${s.slug}`,
    image: `/og/s/${s.slug}/wide.png`,
    fcImage: `/og/s/${s.slug}/fc.png`,
    button: "Read the story",
    type: "article",
  });
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = getStory(slug);
  if (!s) notFound();
  const c = CATEGORY_STYLES[s.category];
  const related = [...getAllStories().values()]
    .filter((o) => o.slug !== s.slug && (o.category === s.category || (s.country && o.country === s.country)))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3);
  const url = `${SITE_URL}/s/${s.slug}`;

  return (
    <article className="mx-auto max-w-3xl px-4 pt-6">
      <nav className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center text-muted underline hover:text-accent">← Today&apos;s edition</Link>
      </nav>

      <div className="mt-2 overflow-hidden rounded-3xl border border-rule" style={{ background: `light-dark(${c.tint}, ${c.tintDark})` }}>
        <div className="flex items-center justify-between p-5">
          <CategoryPill category={s.category} />
          {s.origin === "community" && (
            <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-paper">Community submission</span>
          )}
        </div>
        <div className="flex items-end justify-between px-5 pb-5">
          <Link href={s.country ? `/c/${s.country}` : "/world"} className="flex min-h-11 items-center gap-2 text-ink-2 hover:text-accent">
            <span className="text-4xl leading-none" aria-hidden="true">{flag(s.country)}</span>
            <span className="font-medium underline">{countryName(s.country)}</span>
          </Link>
          <span style={{ color: c.color }} className="opacity-30">
            <CategoryIcon category={s.category} size={72} />
          </span>
        </div>
      </div>

      <header className="mt-6">
        <h1 className="font-serif text-3xl leading-tight font-bold text-balance sm:text-4xl">{s.title}</h1>
        <p className="mt-3 text-sm text-muted">
          <span className="font-medium text-ink-2">{s.source}</span> · <time dateTime={s.publishedAt}>{fmtDate(s.publishedAt, { month: "long", day: "numeric", year: "numeric" })}</time>
        </p>
      </header>

      <p className="mt-5 font-serif text-xl leading-relaxed text-ink-2">{s.summary}</p>
      <p className="mt-2 text-xs text-muted">Summary written by Prighy. Headline as published by {s.source}.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <a href={s.url} rel="noopener" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 font-semibold text-accent-ink hover:opacity-90">
          Read at {s.source} <span aria-hidden="true">↗</span>
        </a>
        <PassItOnButton title={s.passItOn.title} description={s.passItOn.description} storyUrl={url} />
      </div>

      <div className="mt-8">
        <ReceiptsPanel story={s} />
      </div>

      <section aria-labelledby="share" className="mt-8">
        <h2 id="share" className="font-serif text-xl font-semibold">Pass the good news on</h2>
        <div className="mt-3">
          <ShareButtons url={url} text={`${s.title} (via Prighy)`} />
        </div>
      </section>

      <aside aria-labelledby="pass" className="mt-8 rounded-2xl border border-dashed border-rule p-5">
        <h2 id="pass" className="font-serif text-xl font-semibold">Pass it on: {s.passItOn.title}</h2>
        <p className="mt-2 text-ink-2">{s.passItOn.description}</p>
        <p className="mt-2 text-sm text-muted">Turn it into a poidh bounty: anyone who does it and posts proof can claim the reward.</p>
      </aside>

      {related.length > 0 && (
        <section aria-labelledby="more" className="mt-12">
          <h2 id="more" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">More like this</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug}><StoryCard story={r} /></li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
