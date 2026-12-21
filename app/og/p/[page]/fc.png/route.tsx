import { countryName } from "@/lib/countries";
import { countriesWithStories, getCountryCounts, getEdition, getIndex, getPoidh, getRejected, storiesForCountry } from "@/lib/data";
import { FC, siteImage, storyImage } from "@/lib/og";

export const dynamic = "force-static";
export const dynamicParams = true;

const PAGES = ["home", "world", "proven", "filtered", "about", "submit"];

export function generateStaticParams() {
  return [...PAGES, ...countriesWithStories().map((c) => `c-${c}`)].map((page) => ({ page }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  switch (page) {
    case "home": {
      const ed = getEdition();
      const top = ed?.stories[0] ?? getIndex()[0];
      return top ? storyImage(top, FC) : siteImage(FC);
    }
    case "world": {
      const n = Object.keys(getCountryCounts()).length;
      return siteImage(FC, { kicker: "The world, in good news", headline: `${n} countries`, sub: "Verified good news from every continent in the last 30 days. Spin the globe." });
    }
    case "proven": {
      const p = getPoidh();
      return siteImage(FC, { kicker: "Proven on poidh", headline: "Pics or it didn't happen", sub: `${p.claims.length} kindness bounties completed with photo proof, ${p.open.length} open for anyone.` });
    }
    case "filtered": {
      const r = getRejected();
      return siteImage(FC, { kicker: "What we kept out today", headline: `${r.items.length} rejected`, sub: "Clickbait, PR wires, stale news and manufactured positivity. Every rejection, with its reason." });
    }
    case "about":
      return siteImage(FC, { kicker: "How it works", headline: "Shows its work", sub: "A fail-closed gate, an LLM editor, receipts on every story, refreshed every hour." });
    case "submit":
      return siteImage(FC, { kicker: "Submit", headline: "Seen something good?", sub: "Send the link. Same gate as everything else, public verdict with receipts." });
    default: {
      const m = /^c-([A-Z]{2})$/.exec(page);
      if (!m) return new Response("Not found", { status: 404 });
      const n = storiesForCountry(m[1]).length;
      return siteImage(FC, { kicker: "Good news from", headline: countryName(m[1]), flag: m[1], sub: `${n} verified good-news ${n === 1 ? "story, linked to its source" : "stories, each linked to its source"}.` });
    }
  }
}
