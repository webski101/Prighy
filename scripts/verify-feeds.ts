/**
 * Checks every feed in config/feeds.json: fetches it, parses it, and prints OK/FAIL.
 * The hourly ingest does the same check and drops failing feeds for that run.
 * Run: npx tsx scripts/verify-feeds.ts
 */
import { fetchText } from "./ingest/http";
import { loadFeeds, parseFeed } from "./ingest/sources/rss";

async function main() {
  let failed = 0;
  for (const f of loadFeeds()) {
    try {
      const { status, text } = await fetchText(f.url, 15_000, "application/rss+xml, application/xml, text/xml");
      if (status >= 400) throw new Error(`HTTP ${status}`);
      const items = parseFeed(text);
      if (!items.length) throw new Error("no items");
      console.log(`OK    ${f.name}: ${f.url} (${items.length} items; newest: ${items[0].title.slice(0, 60)})`);
    } catch (e) {
      failed++;
      console.log(`FAIL  ${f.name}: ${f.url}: ${(e as Error).message}`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}
main();
