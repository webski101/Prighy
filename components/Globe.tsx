"use client";

import { useEffect, useRef } from "react";
import { CENTROIDS } from "@/lib/centroids";

/** cobe globe, lazily initialised; renders nothing heavy until visible. Static list below is the accessible fallback. */
export default function Globe({ counts, focus }: { counts: Record<string, number>; focus?: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef<{ phi: number; theta: number } | null>(null);

  useEffect(() => {
    if (!focus || !CENTROIDS[focus]) return;
    const [lat, lng] = CENTROIDS[focus];
    target.current = { phi: Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), theta: (lat * Math.PI) / 180 };
  }, [focus]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let globe: { update: (s: object) => void; destroy: () => void } | null = null;
    let raf = 0;
    let cancelled = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const max = Math.max(1, ...Object.values(counts));
    import("cobe").then(({ default: createGlobe }) => {
      if (cancelled) return;
      const size = el.offsetWidth;
      let phi = 4.4; // Africa and Europe first
      let theta = 0.25;
      globe = createGlobe(el, {
        devicePixelRatio: Math.min(2, window.devicePixelRatio || 1),
        width: size * 2,
        height: size * 2,
        phi,
        theta,
        dark: dark ? 1 : 0,
        diffuse: 1.2,
        markerElevation: 0,
        mapSamples: 12000,
        mapBrightness: dark ? 5 : 2.2,
        baseColor: dark ? [0.25, 0.22, 0.18] : [0.96, 0.93, 0.87],
        markerColor: dark ? [0.94, 0.54, 0.36] : [0.65, 0.24, 0.09],
        glowColor: dark ? [0.2, 0.17, 0.13] : [0.95, 0.9, 0.8],
        markers: Object.entries(counts)
          .filter(([iso]) => CENTROIDS[iso])
          .map(([iso, n]) => ({ location: CENTROIDS[iso], size: 0.03 + 0.07 * Math.sqrt(n / max) })),
      });
      const tick = () => {
        const t = target.current;
        if (t) {
          const d = ((((t.phi - phi) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
          phi += d * 0.08;
          theta += (t.theta - theta) * 0.08;
        } else if (!reduce) {
          phi += 0.003;
        }
        globe?.update({ phi, theta });
        raf = requestAnimationFrame(tick);
      };
      tick();
      el.style.opacity = "1";
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      globe?.destroy();
    };
  }, [counts]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="aspect-square w-full max-w-[34rem] opacity-0 transition-opacity duration-700"
      style={{ contain: "layout paint size" }}
    />
  );
}
