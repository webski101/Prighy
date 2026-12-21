import type { Category } from "./types";

export interface CategoryStyle {
  label: string;
  /** solid accent, used on cards and OG images */
  color: string;
  /** soft tint for card backgrounds (light mode) */
  tint: string;
  /** soft tint for dark mode */
  tintDark: string;
  /** 24x24 stroke icon path(s) */
  icon: string;
}

export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  kindness: { label: "Kindness", color: "#9a3412", tint: "#fde9dc", tintDark: "#3a2418", icon: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" },
  science: { label: "Science", color: "#1d4ed8", tint: "#e0e8fb", tintDark: "#1b2540", icon: "M9 3h6M10 3v6L5 19a1 1 0 0 0 1 1.5h12A1 1 0 0 0 19 19l-5-10V3M7.5 14h9" },
  health: { label: "Health", color: "#be123c", tint: "#fbe1e7", tintDark: "#3b1a22", icon: "M3 12h4l2-5 4 10 2-5h6" },
  environment: { label: "Environment", color: "#166534", tint: "#dcf2e2", tintDark: "#16301f", icon: "M5 19c8 0 14-6 14-14-8 0-14 5-14 13zM5 19l7-7" },
  animals: { label: "Animals", color: "#854d0e", tint: "#f8eccb", tintDark: "#352a12", icon: "M8 7a2 2 0 1 0 0-.1M16 7a2 2 0 1 0 0-.1M5 12a2 2 0 1 0 0-.1M19 12a2 2 0 1 0 0-.1M12 13c-3 0-5 3-5 5s2 2 5 2 5 0 5-2-2-5-5-5z" },
  community: { label: "Community", color: "#7c2d12", tint: "#f3e4da", tintDark: "#33231b", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 0 0 0-6M21 20c0-3-2-5.4-4.5-5.9" },
  achievement: { label: "Achievement", color: "#92400e", tint: "#fbecd5", tintDark: "#382814", icon: "M12 15a5 5 0 0 0 5-5V4H7v6a5 5 0 0 0 5 5zM12 15v4M8 21h8M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" },
  innovation: { label: "Innovation", color: "#115e59", tint: "#d8f1ee", tintDark: "#13302d", icon: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1v1h6v-1c0-.4.2-.8.5-1.1A6 6 0 0 0 12 3z" },
};
