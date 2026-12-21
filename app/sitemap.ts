import type { MetadataRoute } from "next";
import { getIndex } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/world", "/proven", "/filtered", "/about", "/submit"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "hourly" as const }));
  return [...pages, ...getIndex().map((s) => ({ url: `${SITE_URL}/s/${s.slug}`, lastModified: s.firstSeenAt }))];
}
