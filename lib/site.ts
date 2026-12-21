export const SITE_NAME = "Proof of Good";
export const TAGLINE = "Only good things, with receipts.";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://prighy.vercel.app").replace(/\/$/, "");
export const REPO_URL = "https://github.com/webski101/prighy";
export const BOUNTY_URL = "https://poidh.xyz/base/bounty/1627";
export const BOUNTY_NUMBER = 1627;
/** Day 1 of the paper. Edition number = days since launch + 1. */
export const LAUNCH_DATE = "2026-12-21";
export const SPLASH_BG = "#f6f0e4";

export function editionNumber(date: string): number {
  const d = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LAUNCH_DATE}T00:00:00Z`);
  return Math.max(1, Math.floor(d / 86_400_000) + 1);
}
