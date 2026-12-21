import { getIndex, getStory } from "@/lib/data";
import { storyImage, WIDE } from "@/lib/og";

export const dynamic = "force-static";
export const dynamicParams = true;

/** prerender the newest stories; older ones render on first request and are cached */
export function generateStaticParams() {
  return getIndex().slice(0, 60).map((s) => ({ slug: s.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = getStory(slug);
  if (!s) return new Response("Not found", { status: 404 });
  return storyImage(s, WIDE);
}
