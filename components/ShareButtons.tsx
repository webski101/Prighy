"use client";

import { useState } from "react";
import { getMiniApp } from "./miniapp";

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-rule bg-card px-4 text-sm font-medium hover:border-ink";

export function ShareButtons({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const [canNative] = useState(() => typeof navigator !== "undefined" && "share" in navigator);

  async function farcaster() {
    const sdk = await getMiniApp();
    if (sdk) {
      await sdk.actions.composeCast({ text, embeds: [url] }).catch(() => undefined);
      return;
    }
    window.open(`https://farcaster.xyz/~/compose?text=${encodeURIComponent(text)}&embeds[]=${encodeURIComponent(url)}`, "_blank", "noopener");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <div className="flex flex-wrap gap-2" aria-label="Share">
      {canNative && (
        <button type="button" className={btn} onClick={() => navigator.share({ title: text, url }).catch(() => undefined)}>
          Share
        </button>
      )}
      <a className={btn} href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener">
        Post on X
      </a>
      <button type="button" className={btn} onClick={farcaster}>
        Cast on Farcaster
      </button>
      <button type="button" className={btn} onClick={copy} aria-live="polite">
        {copied ? "Link copied ✓" : "Copy link"}
      </button>
    </div>
  );
}
