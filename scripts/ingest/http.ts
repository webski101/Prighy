export const USER_AGENT =
  "ProofOfGoodBot/1.0 (+https://github.com/webski101/prighy; good-news aggregator, reads headlines and links only)";

export async function fetchText(url: string, timeoutMs = 8000, accept = "*/*"): Promise<{ status: number; text: string; finalUrl: string }> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept, "Accept-Language": "en" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  // cap at 2 MB so a huge page can't stall the run
  const reader = res.body?.getReader();
  let text = "";
  if (reader) {
    const dec = new TextDecoder();
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      text += dec.decode(value, { stream: true });
      if (size > 2_000_000) {
        await reader.cancel();
        break;
      }
    }
  }
  return { status: res.status, text, finalUrl: res.url || url };
}

/** Run async jobs with a small concurrency limit. */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

export function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lsquo;|&rsquo;/g, "’")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&hellip;/g, "…")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function stripTags(s: string): string {
  return decodeEntities(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
