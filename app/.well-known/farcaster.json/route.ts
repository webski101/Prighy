import { SITE_URL, SPLASH_BG } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Farcaster mini app manifest.
 * TODO(owner): sign this domain with your Farcaster account and paste the result into accountAssociation:
 *   1. Open https://farcaster.xyz/~/developers/mini-apps/manifest (Farcaster app → Settings → Developer → Domains)
 *   2. Enter the production domain (e.g. prighy.vercel.app) and sign
 *   3. Set FARCASTER_HEADER / FARCASTER_PAYLOAD / FARCASTER_SIGNATURE in Vercel (or replace the placeholders below) and redeploy
 */
export function GET() {
  const host = new URL(SITE_URL).host;
  const manifest = {
    accountAssociation: {
      header: process.env.FARCASTER_HEADER || "TODO_SIGN_WITH_FARCASTER",
      payload: process.env.FARCASTER_PAYLOAD || "TODO_SIGN_WITH_FARCASTER",
      signature: process.env.FARCASTER_SIGNATURE || "TODO_SIGN_WITH_FARCASTER",
    },
    miniapp: {
      version: "1",
      name: "Prighy",
      subtitle: "Only good news, with receipts",
      description: "Real, verifiable good news from all over the world, refreshed hourly. Every story links to its source and shows its receipts. Pass it on as a poidh bounty.",
      tagline: "Good news, with receipts",
      iconUrl: `${SITE_URL}/icon-1024.png`,
      homeUrl: SITE_URL,
      imageUrl: `${SITE_URL}/og/site-fc.png`,
      heroImageUrl: `${SITE_URL}/og/site-fc.png`,
      buttonTitle: "Read the good news",
      splashImageUrl: `${SITE_URL}/splash.png`,
      splashBackgroundColor: SPLASH_BG,
      primaryCategory: "news-media",
      tags: ["goodnews", "news", "kindness", "poidh", "base"],
      ogTitle: "Prighy",
      ogDescription: "Only good things happening in the world, with receipts.",
      ogImageUrl: `${SITE_URL}/og/site.png`,
      requiredChains: ["eip155:8453"],
      canonicalDomain: host,
    },
  };
  return Response.json(manifest, { headers: { "Cache-Control": "public, max-age=300" } });
}
