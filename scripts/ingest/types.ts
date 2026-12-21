import type { Origin } from "../../lib/types";

export interface Candidate {
  title: string;
  url: string;
  canonical: string;
  source: string;
  domain: string;
  publishedAt: string;
  /** feed description / snippet: sent to the judge only, never stored */
  snippet: string;
  origin: Origin;
  /** 3 = curated good-news outlet, 2 = science wire, 1 = GDELT / community */
  tier: number;
  issue?: number;
}

export interface RejectionRecord {
  title: string;
  domain: string;
  reason: string;
  issue?: number;
}
