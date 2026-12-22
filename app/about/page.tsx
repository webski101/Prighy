import Link from "next/link";
import { getState } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { BOUNTY_URL, REPO_URL } from "@/lib/site";
import feedsConfig from "@/config/feeds.json";

export const metadata = pageMeta({
  title: "How it works",
  description: "Where Prighy's stories come from, the fail-closed gate every story must pass, and how the site refreshes itself every hour.",
  path: "/about",
  fcImage: "/og/p/about/fc.png",
  button: "How Prighy works",
});

const GATE = [
  ["Dedupe", "Canonical URL (tracking junk stripped) and normalized headline. Near-duplicates (title-word overlap ≥ 60%) are clustered: more outlets = more corroboration, never two cards."],
  ["Blocklist", "PR wires (PR Newswire, Business Wire, GlobeNewswire, EIN Presswire…) and known content farms never get in."],
  ["Bait filter", "“You won't believe”, “will make you cry”, “goes viral”, listicles, two or more “!”, and SHOUTING headlines are rejected."],
  ["Freshness", "Published within the last 7 days."],
  ["The editor", "A small LLM checks each story is a real event, genuinely positive, and not manufactured: no corporate PR, product launches, celebrity gestures, sponsored content, astroturf or unverifiable viral anecdotes. It must be ≥ 70% confident. It writes our own 25-word summary and a safe, local “pass it on” action."],
  ["Live link + primary sources", "We fetch the article (headline page only, never stored) to confirm the link works and record links to primary sources: doi.org, .gov, .edu, WHO, UN, Nature, Science, The Lancet, NEJM, arXiv and recognized NGOs."],
  ["Rules-only fallback", "If the LLM is unavailable, only stories from our curated good-news outlets that pass the checks above and contain positive keywords (and no negative ones) are published, marked “rules”."],
];

export default function About() {
  const state = getState();
  const run = state?.lastRun;
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8">
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">How Prighy works</h1>
      <p className="mt-4 font-serif text-xl leading-relaxed text-ink-2">
        A newspaper that only prints good news, and shows its work. No accounts, no ads, no infinite outrage. Every story links to the outlet that
        reported it, with receipts for why we believe it.
      </p>

      <section className="mt-10" aria-labelledby="sources">
        <h2 id="sources" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Where stories come from</h2>
        <ul className="mt-4 space-y-3 text-ink-2">
          <li>
            <strong className="text-ink">Curated good-news outlets</strong> via RSS:{" "}
            {feedsConfig.feeds.map((f, i) => (
              <span key={f.url}>
                <a href={f.url} className="underline hover:text-accent">{f.name}</a>
                {i < feedsConfig.feeds.length - 1 ? ", " : "."}
              </span>
            ))}{" "}
            Each feed is re-checked every run; a feed that fails is skipped and logged.
          </li>
          <li>
            <strong className="text-ink">The whole world</strong> via the <a href="https://www.gdeltproject.org/" className="underline hover:text-accent">GDELT</a> news index,
            which translates coverage in 65 languages. Each hour we ask about 8 countries for very positive-toned coverage, rotating toward countries
            that rarely make international headlines. This is a best-effort extra: GDELT is often rate-limited, and most stories come from the outlets above.
          </li>
          <li>
            <strong className="text-ink">poidh on Base</strong>: accepted kindness bounties (people paid on-chain for real-world good, with photo proof)
            and open ones anyone can still complete. See <Link href="/proven" className="underline hover:text-accent">Proven</Link>.
          </li>
          <li>
            <strong className="text-ink">You</strong>: <Link href="/submit" className="underline hover:text-accent">submit a link</Link>. It runs
            through exactly the same gate and you get a public verdict with receipts.
          </li>
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="gate">
        <h2 id="gate" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">The gate (fail-closed)</h2>
        <p className="mt-3 text-ink-2">A story is published only if it passes every check. Every rejection is logged with its reason on <Link href="/filtered" className="underline hover:text-accent">What we kept out</Link>.</p>
        <ol className="mt-4 space-y-4">
          {GATE.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[2rem_1fr] gap-2">
              <span className="font-serif text-2xl font-semibold text-accent">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{t}</h3>
                <p className="text-ink-2">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-ink-2">
          Stories are ranked by corroboration (distinct outlets) + primary sources + source tier + recency. The <strong>morning edition</strong> is
          built on the first run after midnight UTC: 7 stories, at least 4 continents, at most 2 per continent, at least 3 categories.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="refresh">
        <h2 id="refresh" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Always refreshing</h2>
        <p className="mt-3 text-ink-2">
          A GitHub Action runs at 17 minutes past every hour, writes JSON into the repository, and every commit redeploys this static site. There is no
          database and no server to keep alive, so it keeps evolving long after the bounty ends.
        </p>
        {run && (
          <p className="mt-3 rounded-xl bg-paper-2 p-3 text-sm text-ink-2">
            Last run {new Date(run.at).toUTCString()}: {run.candidates} candidates, {run.published} published, {run.merged} corroborated, {run.rejected} rejected.
            Judge: {run.judge}.
          </p>
        )}
      </section>

      <section className="mt-10" aria-labelledby="copyright">
        <h2 id="copyright" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Respecting publishers</h2>
        <p className="mt-3 text-ink-2">
          We store only the headline as published, the outlet, the link, the date and our own summary. We never copy article text or publisher
          images; card art is generated from the category and the country flag. poidh proof photos are shown with attribution and a link to poidh.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="links">
        <h2 id="links" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Open source</h2>
        <p className="mt-3 text-ink-2">
          MIT licensed: <a href={REPO_URL} className="underline hover:text-accent">{REPO_URL.replace("https://", "")}</a>. Built for{" "}
          <a href={BOUNTY_URL} className="underline hover:text-accent">poidh bounty #1627</a>.
        </p>
      </section>
    </div>
  );
}
