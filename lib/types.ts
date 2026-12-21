export const CATEGORIES = [
  "kindness",
  "science",
  "health",
  "environment",
  "animals",
  "community",
  "achievement",
  "innovation",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const MANUFACTURED = [
  "none",
  "corporate_pr",
  "product_launch",
  "celebrity",
  "sponsored",
  "astroturf",
  "unverifiable_viral",
] as const;
export type Manufactured = (typeof MANUFACTURED)[number];

export type Origin = "rss" | "gdelt" | "community";

export interface PassItOn {
  title: string;
  description: string;
}

export interface Receipts {
  /** distinct registrable domains that reported the story */
  outlets: number;
  /** links from the article to primary sources (doi.org, .gov, .edu, who.int, ...) */
  primarySources: string[];
  /** "llm:<model>" or "rules" */
  judge: string;
  /** 0..1, judge confidence (rules judge reports a fixed 0.7) */
  confidence: number;
  /** names of every gate check this story passed */
  checks: string[];
}

export interface Outlet {
  domain: string;
  source: string;
  url: string;
  title: string;
}

export interface Story {
  slug: string;
  /** headline exactly as published */
  title: string;
  url: string;
  source: string;
  domain: string;
  publishedAt: string;
  firstSeenAt: string;
  /** ISO-3166 alpha-2, where it happened; null when global / unknown */
  country: string | null;
  category: Category;
  /** our own words, <= 25 words */
  summary: string;
  passItOn: PassItOn;
  origin: Origin;
  /** GitHub issue number for community submissions */
  issue?: number;
  outlets: Outlet[];
  receipts: Receipts;
  score: number;
}

/** The subset of a story that a card renders. */
export type CardStory = Pick<Story, "slug" | "title" | "source" | "publishedAt" | "country" | "category" | "summary" | "origin"> & {
  receipts: Pick<Receipts, "outlets" | "primarySources">;
};

export interface Edition {
  number: number;
  date: string;
  builtAt: string;
  slugs: string[];
  /** true when the diversity rules could not be fully met with the stories available */
  relaxed: boolean;
}

export interface Rejection {
  title: string;
  domain: string;
  reason: string;
  at: string;
}

export interface PoidhClaim {
  bountyId: number;
  webId: number;
  bountyTitle: string;
  bountyDescription: string;
  amountEth: string;
  claimId: number;
  claimTitle: string;
  claimDescription: string;
  image: string | null;
  mediaType: "image" | "video" | null;
  createdAt: string;
  url: string;
}

export interface PoidhOpenBounty {
  bountyId: number;
  webId: number;
  title: string;
  description: string;
  amountEth: string;
  createdAt: string;
  url: string;
}

export interface PoidhData {
  updatedAt: string;
  minBountyAmountWei: string | null;
  claims: PoidhClaim[];
  open: PoidhOpenBounty[];
}

export interface RunLog {
  at: string;
  durationSec: number;
  judge: string;
  fetched: Record<string, number>;
  failedFeeds: string[];
  gdelt: { country: string; status: string; items: number }[];
  candidates: number;
  published: number;
  merged: number;
  rejected: number;
  submissions: number;
  poidh: string;
}

export interface State {
  launch: string;
  poidhNextBountyId: number;
  poidhKnownKindness: number[];
  poidhNotKindness: number[];
  /** who classified poidh bounties: a better judge (or stricter rules) triggers a full re-check */
  poidhJudge?: string;
  lastEditionDate: string | null;
  gdeltRound: number;
  /** canonical-url hash -> ISO date first seen (pruned after 10 days) */
  seen: Record<string, string>;
  lastRun: RunLog | null;
}
