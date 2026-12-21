import { readFileSync } from "node:fs";
import path from "node:path";

export interface Blocklist {
  pr_wires: string[];
  content_farms: string[];
}

export function loadBlocklist(file = path.join(process.cwd(), "config/blocklist.json")): string[] {
  const b = JSON.parse(readFileSync(file, "utf8")) as Blocklist;
  return [...b.pr_wires, ...b.content_farms].map((d) => d.toLowerCase());
}

/** True when the domain, or any parent of it, is on the list. */
export function isBlocked(domain: string, list: string[]): boolean {
  const d = domain.toLowerCase().replace(/^www\./, "");
  return list.some((b) => d === b || d.endsWith(`.${b}`));
}
