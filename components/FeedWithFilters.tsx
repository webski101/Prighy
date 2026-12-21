"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type Category, type Story } from "@/lib/types";
import { CATEGORY_STYLES } from "@/lib/categories";
import { StoryCard } from "./StoryCard";

export function FeedWithFilters({ stories, pageSize = 24 }: { stories: Story[]; pageSize?: number }) {
  const [cat, setCat] = useState<Category | "all">("all");
  const [shown, setShown] = useState(pageSize);
  const present = useMemo(() => CATEGORIES.filter((c) => stories.some((s) => s.category === c)), [stories]);
  const list = cat === "all" ? stories : stories.filter((s) => s.category === cat);

  return (
    <div>
      <div role="group" aria-label="Filter by category" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(["all", ...present] as const).map((c) => {
          const active = c === cat;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setCat(c);
                setShown(pageSize);
              }}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${
                active ? "border-ink bg-ink text-paper" : "border-rule bg-card text-ink-2 hover:border-ink-2"
              }`}
            >
              {c === "all" ? "All" : CATEGORY_STYLES[c].label}
              <span className="ml-1.5 text-xs opacity-70">{c === "all" ? stories.length : stories.filter((s) => s.category === c).length}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, shown).map((s) => (
          <li key={s.slug}>
            <StoryCard story={s} />
          </li>
        ))}
      </ul>
      {list.length > shown && (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={() => setShown((n) => n + pageSize)} className="min-h-11 rounded-full border border-ink px-6 font-medium hover:bg-ink hover:text-paper">
            Show more good news
          </button>
        </div>
      )}
      {!list.length && <p className="mt-6 text-muted">Nothing in this category yet. Check back after the next hourly refresh.</p>}
    </div>
  );
}
