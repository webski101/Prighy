/**
 * Checks every feed in config/feeds.json (or the file given): fetches it, parses it, and prints OK/FAIL
 * with how many items are fresh enough for the gate.
 * Run: npx tsx scripts/verify-feeds.ts [config/feed-candidates.json]
 */
import { freshnessReason } from "./ingest/gate/freshness";
import { fetchText, pool } from "./ingest/http";
import { loadFeeds, parseFeed } from "./ingest/sources/rss";

async function main() {
  let failed = 0;
  await pool(loadFeeds(process.argv[2]), 6, async (f) => {
    try {
      const { status, text } = await fetchText(f.url, 15_000, "application/rss+xml, application/xml, text/xml");
      if (status >= 400) throw new Error(`HTTP ${status}`);
      const items = parseFeed(text);
      if (!items.length) throw new Error("no items");
      const fresh = items.filter((i) => !freshnessReason(i.date));
      console.log(`OK    ${f.name}: ${f.url} (${fresh.length}/${items.length} fresh, newest dated "${items[0].date}")\n${fresh.slice(0, 5).map((i) => `        ${i.title.slice(0, 100)}`).join("\n")}`);
    } catch (e) {
      failed++;
      console.log(`FAIL  ${f.name}: ${f.url}: ${(e as Error).message}`);
    }
  });
  process.exitCode = failed && !process.argv[2] ? 1 : 0;
}
main();
