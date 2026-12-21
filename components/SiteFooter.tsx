import Link from "next/link";
import { BOUNTY_URL, REPO_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          <a href={BOUNTY_URL} className="font-medium text-ink underline decoration-accent decoration-2 hover:text-accent">
            Built for poidh bounty #1627
          </a>
          <span aria-hidden="true"> · </span>
          <a href={REPO_URL} className="underline hover:text-accent">
            Open source on GitHub (MIT)
          </a>
        </p>
        <p className="flex flex-wrap gap-x-4">
          <Link href="/about" className="inline-flex min-h-11 items-center underline hover:text-accent">How it works</Link>
          <Link href="/filtered" className="inline-flex min-h-11 items-center underline hover:text-accent">What we kept out</Link>
          <Link href="/submit" className="inline-flex min-h-11 items-center underline hover:text-accent">Submit a story</Link>
        </p>
      </div>
    </footer>
  );
}
