import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoryCard } from "@/components/StoryCard";
import { COUNTRY_BY_ISO, CONTINENT_NAMES, countryName, flag } from "@/lib/countries";
import { countriesWithStories, storiesForCountry } from "@/lib/data";
import { pageMeta } from "@/lib/meta";

export const dynamicParams = true;

export function generateStaticParams() {
  return countriesWithStories().map((iso) => ({ iso }));
}

export async function generateMetadata({ params }: { params: Promise<{ iso: string }> }): Promise<Metadata> {
  const { iso } = await params;
  const code = iso.toUpperCase();
  const n = storiesForCountry(code).length;
  return pageMeta({
    title: `Good news from ${countryName(code)}`,
    description: `${n} verified good-news ${n === 1 ? "story" : "stories"} from ${countryName(code)}, linked to the source with receipts.`,
    path: `/c/${code}`,
    fcImage: `/og/p/c-${code}/fc.png`,
    button: `Good news from ${countryName(code)}`.slice(0, 32),
  });
}

export default async function CountryPage({ params }: { params: Promise<{ iso: string }> }) {
  const { iso } = await params;
  const code = iso.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) notFound();
  const stories = storiesForCountry(code);
  if (!stories.length && !COUNTRY_BY_ISO[code]) notFound();
  const c = COUNTRY_BY_ISO[code];
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8">
      <Link href="/world" className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-accent">← The world</Link>
      <div className="flex items-center gap-4">
        <span className="text-6xl leading-none" aria-hidden="true">{flag(code)}</span>
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] text-muted uppercase">{c ? CONTINENT_NAMES[c.continent] : ""}</p>
          <h1 className="font-serif text-4xl font-bold sm:text-5xl">Good news from {countryName(code)}</h1>
        </div>
      </div>
      <p className="mt-3 text-lg text-ink-2">
        {stories.length} verified {stories.length === 1 ? "story" : "stories"}.
      </p>
      {stories.length ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((s) => (
            <li key={s.slug}><StoryCard story={s} /></li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-muted">No stories here yet. Our search rotates through every country; check back soon, or <Link href="/submit" className="underline">submit one</Link>.</p>
      )}
    </div>
  );
}
