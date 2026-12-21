import type { Metadata } from "next";
import { SITE_NAME, SITE_URL, SPLASH_BG, TAGLINE } from "./site";

interface MetaOpts {
  title?: string;
  description?: string;
  path: string;
  /** 1200x630 image path (og:image / twitter:image) */
  image?: string;
  /** 1200x800 (3:2) image path for the Farcaster embed */
  fcImage?: string;
  /** Farcaster button label, max 32 chars */
  button?: string;
  type?: "website" | "article";
}

export function miniappEmbed(path: string, fcImage: string, button: string) {
  return JSON.stringify({
    version: "1",
    imageUrl: `${SITE_URL}${fcImage}`,
    button: {
      title: button.slice(0, 32),
      action: {
        type: "launch_miniapp",
        url: `${SITE_URL}${path}`,
        name: SITE_NAME,
        splashImageUrl: `${SITE_URL}/splash.png`,
        splashBackgroundColor: SPLASH_BG,
      },
    },
  });
}

export function pageMeta(o: MetaOpts): Metadata {
  const title = o.title ? `${o.title} · ${SITE_NAME}` : `${SITE_NAME}: ${TAGLINE}`;
  const description = o.description ?? "Real, verifiable good news from all over the world, refreshed every hour. Every story links to its source and shows its receipts.";
  const image = o.image ?? "/og/site.png";
  const fcImage = o.fcImage ?? "/og/site-fc.png";
  return {
    title,
    description,
    alternates: { canonical: o.path },
    openGraph: {
      title,
      description,
      url: o.path,
      siteName: SITE_NAME,
      type: o.type ?? "website",
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    other: {
      "fc:miniapp": miniappEmbed(o.path, fcImage, o.button ?? "Read the good news"),
    },
  };
}
