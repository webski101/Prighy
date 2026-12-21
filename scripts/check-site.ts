/**
 * Release check. Usage: npx tsx scripts/check-site.ts [baseUrl]
 *  - every shareable page type has og:image, twitter:card and a valid fc:miniapp tag, and their images load
 *  - footer links to the bounty and the repo
 */
import { readFileSync } from "node:fs";
import { EnvHttpProxyAgent, setGlobalDispatcher } from "undici";
import type { Story } from "../lib/types";
import { BOUNTY_URL, REPO_URL, SITE_URL } from "../lib/site";

setGlobalDispatcher(new EnvHttpProxyAgent());
const base = (process.argv[2] || SITE_URL).replace(/\/$/, "");
const story = (JSON.parse(readFileSync("data/index.json", "utf8")) as Story[]).find((s) => s.country)!;
const pages = ["/", `/s/${story.slug}`, "/world", `/c/${story.country}`, "/proven", "/filtered", "/about", "/submit"];

const unescape = (s: string) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const tag = (html: string, key: string) => {
  const m = new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html);
  return m ? unescape(m[1]) : null;
};
/** absolute URLs in the tags point at production; load them from the site being checked */
const local = (u: string) => u.replace(SITE_URL, base);

async function image(url: string, w: number, h: number): Promise<string | null> {
  const res = await fetch(local(url));
  const buf = Buffer.from(await res.arrayBuffer());
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/png")) return `${url}: HTTP ${res.status}`;
  const got = [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  return got[0] === w && got[1] === h ? null : `${url}: ${got.join("x")}, wanted ${w}x${h}`;
}

async function main() {
  let failed = 0;
  for (const p of pages) {
    const problems: (string | null)[] = [];
    const res = await fetch(base + p);
    const html = await res.text();
    if (!res.ok) problems.push(`HTTP ${res.status}`);
    const og = tag(html, "og:image");
    if (og) problems.push(await image(og, 1200, 630));
    else problems.push("no og:image");
    if (tag(html, "twitter:card") !== "summary_large_image") problems.push("no twitter:card");
    try {
      const fc = JSON.parse(tag(html, "fc:miniapp") ?? "");
      if (fc.version !== "1" || fc.button.title.length > 32 || fc.button.action.type !== "launch_miniapp") problems.push("bad fc:miniapp");
      problems.push(await image(fc.imageUrl, 1200, 800), await image(fc.button.action.splashImageUrl, 200, 200));
    } catch {
      problems.push("no valid fc:miniapp");
    }
    if (!html.includes(BOUNTY_URL)) problems.push("no bounty link");
    if (!html.includes(REPO_URL)) problems.push("no repo link");
    const bad = problems.filter(Boolean);
    if (bad.length) failed++;
    console.log(`${bad.length ? "FAIL" : "OK  "} ${p}${bad.length ? `: ${bad.join("; ")}` : ""}`);
  }
  const m = await fetch(`${base}/.well-known/farcaster.json`);
  const manifest = (await m.json()) as { accountAssociation: { header: string } };
  console.log(`${m.ok ? "OK  " : "FAIL"} /.well-known/farcaster.json${manifest.accountAssociation.header.startsWith("TODO") ? " (accountAssociation still needs signing)" : ""}`);
  process.exitCode = failed || !m.ok ? 1 : 0;
}
main();
