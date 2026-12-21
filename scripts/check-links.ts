/**
 * Checks that every published story link answers 2xx/3xx.
 *   npx tsx scripts/check-links.ts          report only
 *   npx tsx scripts/check-links.ts --drop   also remove dead stories from data/
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";
import type { Story } from "../lib/types";
import { fetchText, pool } from "./ingest/http";

setGlobalDispatcher(new EnvHttpProxyAgent({ connect: { timeout: 20_000 } }));

async function main() {
  const drop = process.argv.includes("--drop");
  const stories = JSON.parse(readFileSync("data/index.json", "utf8")) as Story[];
  const dead = new Set<string>();
  await pool(stories, 6, async (s) => {
    let status = "unreachable";
    for (let i = 0; i < 2; i++) {
      try {
        const res = await fetchText(s.url, 15_000, "text/html");
        status = String(res.status);
        if (res.status < 400) return;
      } catch (e) {
        status = (e as Error).message;
      }
    }
    dead.add(s.slug);
    console.log(`DEAD  ${status}  ${s.url}`);
  });
  console.log(`${stories.length - dead.size}/${stories.length} story links alive`);
  if (drop && dead.size) {
    for (const f of ["data/index.json", ...readdirSync("data/stories").filter((x) => x.endsWith(".json")).map((x) => `data/stories/${x}`)]) {
      const list = JSON.parse(readFileSync(f, "utf8")) as Story[];
      writeFileSync(f, `${JSON.stringify(list.filter((s) => !dead.has(s.slug)), null, 1)}\n`);
    }
    console.log(`dropped ${dead.size}`);
  } else if (dead.size) process.exitCode = 1;
}
main();
