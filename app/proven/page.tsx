import { ProofImage, trimEth } from "@/components/ProvenStrip";
import { PassItOnButton } from "@/components/PassItOnButton";
import { fmtDate } from "@/components/format";
import { getPoidh } from "@/lib/data";
import { pageMeta } from "@/lib/meta";
import { SITE_URL } from "@/lib/site";

export const metadata = pageMeta({
  title: "Proven on poidh",
  description: "Real-world kindness, paid on-chain: accepted poidh bounties with photo proof, plus open kindness bounties anyone can still complete.",
  path: "/proven",
  fcImage: "/og/p/proven/fc.png",
  button: "See the proof",
});

export default function Proven() {
  const { claims, open, updatedAt } = getPoidh();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8">
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">Proven on poidh</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-2">
        On <a href="https://poidh.xyz" className="underline hover:text-accent">poidh</a> (“pics or it didn&apos;t happen”), people put ETH on Base behind a
        real-world task, and pay whoever proves they did it. These are the kindness ones.
      </p>

      <section aria-labelledby="claims" className="mt-10">
        <h2 id="claims" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
          Done, with proof <span className="text-base font-normal text-muted">({claims.length})</span>
        </h2>
        {claims.length === 0 ? (
          <p className="mt-4 text-muted">No accepted kindness claims yet. Be the first: pick an open bounty below.</p>
        ) : (
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {claims.map((c) => (
              <li key={c.claimId} className="overflow-hidden rounded-2xl border border-rule bg-card">
                <a href={c.url} className="group block">
                  <ProofImage claim={c} className="aspect-[4/3] w-full" />
                  <div className="p-4">
                    <p className="font-serif text-lg leading-snug font-semibold group-hover:text-accent">{c.bountyTitle}</p>
                    {c.claimTitle && <p className="mt-1 text-sm text-ink-2">Proof: “{c.claimTitle}”</p>}
                    <p className="mt-3 flex flex-wrap gap-x-3 text-xs text-muted">
                      {Number(c.amountEth) > 0 && <span className="font-semibold text-ink-2">{trimEth(c.amountEth)} ETH</span>}
                      <span>{fmtDate(c.createdAt, { month: "short", day: "numeric", year: "numeric" })}</span>
                      <span>Photo via poidh · bounty #{c.webId} ↗</span>
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="open" className="mt-14">
        <h2 id="open" className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
          Open: anyone can do these <span className="text-base font-normal text-muted">({open.length})</span>
        </h2>
        {open.length === 0 ? (
          <p className="mt-4 text-muted">No open kindness bounties right now. Start one:</p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {open.map((b) => (
              <li key={b.bountyId}>
                <a href={b.url} className="group flex h-full flex-col rounded-2xl border border-rule bg-card p-5 hover:border-ink">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-serif text-lg leading-snug font-semibold group-hover:text-accent">{b.title}</p>
                    <span className="shrink-0 rounded-full bg-paper-2 px-3 py-1 text-sm font-semibold tabular-nums">{trimEth(b.amountEth)} ETH</span>
                  </div>
                  <p className="clamp-3 mt-2 text-sm text-ink-2">{b.description}</p>
                  <p className="mt-auto pt-3 text-xs text-muted">Posted {fmtDate(b.createdAt, { month: "short", day: "numeric", year: "numeric" })} · claim it on poidh ↗</p>
                </a>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8 rounded-2xl border border-dashed border-rule p-6 text-center">
          <p className="font-serif text-xl font-semibold">Start your own kindness bounty</p>
          <p className="mt-1 text-ink-2">Pick a task, put a little ETH behind it, and let someone prove they did it.</p>
          <div className="mt-4 flex justify-center">
            <PassItOnButton
              variant="primary"
              title="Do one quiet kind thing today"
              description="Do something kind for a neighbor or a local helper today, like carrying groceries or writing a thank-you note. Post a photo as proof. pics or it didn't happen"
              storyUrl={`${SITE_URL}/proven`}
            />
          </div>
        </div>
      </section>
      {updatedAt && <p className="mt-8 text-xs text-muted">Read from the poidh contract on Base at {new Date(updatedAt).toUTCString()}.</p>}
    </div>
  );
}
