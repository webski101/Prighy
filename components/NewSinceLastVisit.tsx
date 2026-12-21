"use client";

import { useEffect, useState } from "react";

const KEY = "prighy:lastVisit";

/** "N new since your last visit": compares firstSeenAt with a timestamp in localStorage. */
export function NewSinceLastVisit({ seenAt }: { seenAt: string[] }) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let last: string | null = null;
    try {
      last = window.localStorage.getItem(KEY);
      window.localStorage.setItem(KEY, new Date().toISOString());
    } catch {
      return; // storage blocked (private mode, embedded webview): just don't show the banner
    }
    if (!last) return;
    const n = seenAt.filter((t) => t > last!).length;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists after hydration
    setCount(n);
  }, [seenAt]);
  if (count === null) return null;
  return (
    <p role="status" className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-ink">
      {count > 0 ? `${count} new since your last visit` : "You're all caught up"}
    </p>
  );
}
