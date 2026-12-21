"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { CONTINENT_NAMES, COUNTRY_BY_ISO, countryName, flag, type Continent } from "@/lib/countries";

const Globe = dynamic(() => import("./Globe"), { ssr: false });

/** Weighted toward countries with the fewest stories: weight = 1 / count. */
function spin(counts: Record<string, number>): string | null {
  const entries = Object.entries(counts).filter(([, n]) => n > 0);
  if (!entries.length) return null;
  const total = entries.reduce((s, [, n]) => s + 1 / n, 0);
  let r = Math.random() * total;
  for (const [iso, n] of entries) {
    r -= 1 / n;
    if (r <= 0) return iso;
  }
  return entries.at(-1)![0];
}

export function WorldExplorer({ counts }: { counts: Record<string, number> }) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, ...Object.values(counts));
  const byContinent = new Map<Continent | "XX", [string, number][]>();
  for (const [iso, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    const c = COUNTRY_BY_ISO[iso]?.continent ?? "XX";
    if (!byContinent.has(c)) byContinent.set(c, []);
    byContinent.get(c)!.push([iso, n]);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col items-center">
        <Globe counts={counts} focus={picked} />
        <div className="mt-4 flex flex-col items-center gap-3 text-center" aria-live="polite">
          <button
            type="button"
            onClick={() => setPicked(spin(counts))}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-7 text-lg font-semibold text-accent-ink hover:opacity-90"
          >
            <span aria-hidden="true">🎲</span> Spin the globe
          </button>
          <p className="text-sm text-muted">Lands on a country with good news, favoring the ones you rarely hear about.</p>
          {picked && (
            <Link href={`/c/${picked}`} className="fade-up mt-1 inline-flex min-h-11 items-center gap-2 rounded-2xl border border-rule bg-card px-5 py-3 text-lg font-semibold hover:border-ink">
              <span className="text-3xl" aria-hidden="true">{flag(picked)}</span>
              {countryName(picked)}: {counts[picked]} {counts[picked] === 1 ? "story" : "stories"} →
            </Link>
          )}
        </div>
      </div>

      <div>
        <h2 className="border-b border-rule pb-2 font-serif text-2xl font-semibold">Good news by country, last 30 days</h2>
        {[...byContinent.entries()].map(([c, list]) => (
          <section key={c} className="mt-5" aria-label={c === "XX" ? "Other" : CONTINENT_NAMES[c]}>
            <h3 className="text-xs font-semibold tracking-[0.15em] text-muted uppercase">{c === "XX" ? "Other" : CONTINENT_NAMES[c]}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {list.map(([iso, n]) => (
                <li key={iso}>
                  <Link
                    href={`/c/${iso}`}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-rule px-3 py-2 text-sm hover:border-ink"
                    style={{ background: `color-mix(in oklab, var(--accent) ${Math.round(8 + 40 * Math.sqrt(n / max))}%, var(--card))` }}
                  >
                    <span className="truncate">
                      <span aria-hidden="true">{flag(iso)} </span>
                      {countryName(iso)}
                    </span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
