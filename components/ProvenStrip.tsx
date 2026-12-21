import Link from "next/link";
import type { PoidhClaim } from "@/lib/types";

export function ProofImage({ claim, className = "" }: { claim: PoidhClaim; className?: string }) {
  if (!claim.image) {
    return (
      <div className={`flex items-center justify-center bg-paper-2 text-4xl ${className}`} aria-hidden="true">
        📸
      </div>
    );
  }
  if (claim.mediaType === "video") {
    return <video src={claim.image} className={`object-cover ${className}`} muted playsInline preload="none" aria-label={`Proof video: ${claim.claimTitle}`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- remote IPFS/Arweave proof images, attributed and linked to poidh
  return <img src={claim.image} alt={`Proof photo: ${claim.claimTitle || claim.bountyTitle}`} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}

export function ProvenStrip({ claims }: { claims: PoidhClaim[] }) {
  if (!claims.length) return null;
  return (
    <section aria-labelledby="proven" className="mx-auto mt-14 max-w-6xl px-4">
      <div className="flex items-end justify-between gap-4 border-b border-rule pb-2">
        <h2 id="proven" className="font-serif text-2xl font-semibold">Proven on poidh</h2>
        <Link href="/proven" className="inline-flex min-h-11 items-center text-sm font-medium underline hover:text-accent">
          See all proof →
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">Real people paid on-chain for real-world kindness. Photo proof, accepted by the bounty creator.</p>
      <ul className="no-scrollbar -mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2">
        {claims.slice(0, 10).map((c) => (
          <li key={c.claimId} className="w-64 shrink-0 snap-start">
            <a href={c.url} className="group block overflow-hidden rounded-2xl border border-rule bg-card hover:shadow-md">
              <ProofImage claim={c} className="aspect-[4/3] w-full" />
              <div className="p-3">
                <p className="line-clamp-2 font-serif font-semibold group-hover:text-accent">{c.bountyTitle}</p>
                <p className="mt-1 text-xs text-muted">
                  {Number(c.amountEth) > 0 ? `${trimEth(c.amountEth)} ETH · ` : ""}proof on poidh
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function trimEth(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return n >= 0.01 ? n.toFixed(3).replace(/\.?0+$/, "") : n.toPrecision(2);
}
