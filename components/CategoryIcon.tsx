import { CATEGORY_STYLES } from "@/lib/categories";
import type { Category } from "@/lib/types";

export function CategoryIcon({ category, size = 20, className = "" }: { category: Category; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={CATEGORY_STYLES[category].icon} />
    </svg>
  );
}

export function CategoryPill({ category }: { category: Category }) {
  const s = CATEGORY_STYLES[category];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: `light-dark(${s.color}, color-mix(in oklab, ${s.color} 45%, white))` }}>
      <CategoryIcon category={category} size={16} />
      {s.label}
    </span>
  );
}
