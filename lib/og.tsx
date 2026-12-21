/* eslint-disable @next/next/no-img-element -- rendered to PNG by next/og, not to HTML */
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { CATEGORY_STYLES } from "./categories";
import { countryName } from "./countries";
import type { Story } from "./types";

const PAPER = "#f6f0e4";
const INK = "#1d1a16";
const MUTED = "#5e554a";
const ACCENT = "#a63d17";
const RULE = "#d8ccb6";

let fontsP: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" | "italic" }[]> | null = null;
function fonts() {
  const dir = path.join(process.cwd(), "assets/fonts");
  fontsP ??= Promise.all([
    readFile(path.join(dir, "fraunces-latin-600-normal.woff")).then((data) => ({ name: "Fraunces", data, weight: 600 as const, style: "normal" as const })),
    readFile(path.join(dir, "fraunces-latin-700-normal.woff")).then((data) => ({ name: "Fraunces", data, weight: 700 as const, style: "normal" as const })),
    readFile(path.join(dir, "fraunces-latin-400-italic.woff")).then((data) => ({ name: "Fraunces", data, weight: 400 as const, style: "italic" as const })),
    readFile(path.join(dir, "inter-latin-400-normal.woff")).then((data) => ({ name: "Inter", data, weight: 400 as const, style: "normal" as const })),
    readFile(path.join(dir, "inter-latin-600-normal.woff")).then((data) => ({ name: "Inter", data, weight: 600 as const, style: "normal" as const })),
  ]);
  return fontsP;
}

/** Bundled Twemoji flag (CC-BY 4.0) as a data URI, so OG rendering never needs the network. */
export function flagSrc(iso: string | null): string {
  const file = path.join(process.cwd(), "assets/flags", `${iso && /^[A-Z]{2}$/.test(iso) ? iso : "world"}.svg`);
  const svg = readFileSync(existsSync(file) ? file : path.join(process.cwd(), "assets/flags/world.svg"));
  return `data:image/svg+xml;base64,${svg.toString("base64")}`;
}

function Check({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export const WIDE = { width: 1200, height: 630 };
export const FC = { width: 1200, height: 800 };

async function render(node: React.ReactElement, size: { width: number; height: number }) {
  return new ImageResponse(node, {
    ...size,
    fonts: await fonts(),
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

function Seal({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill={ACCENT} />
      <circle cx="16" cy="16" r="11.5" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="2 2" />
      <path d="M10.5 16.5l3.6 3.6 7.4-8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BountyTag({ small = false }: { small?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "Inter", fontSize: small ? 22 : 26, color: MUTED }}>
      <div style={{ display: "flex", background: INK, color: PAPER, borderRadius: 999, padding: small ? "6px 14px" : "8px 18px", fontWeight: 600 }}>
        a poidh bounty #1627 build
      </div>
    </div>
  );
}

/** Site-wide card. */
export async function siteImage(size = WIDE, opts: { kicker?: string; headline?: string; sub?: string; flag?: string } = {}) {
  const tall = size.height > 700;
  return render(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: PAPER, color: INK, padding: tall ? 72 : 64, fontFamily: "Inter" }}>
      <div style={{ display: "flex", borderTop: `3px solid ${RULE}`, paddingTop: 18, justifyContent: "space-between", fontSize: 24, color: MUTED, letterSpacing: 4, textTransform: "uppercase" }}>
        <span>{opts.kicker ?? "The good news, with receipts"}</span>
        <span>Refreshed hourly</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: tall ? 64 : 40 }}>
        {opts.flag ? <img src={flagSrc(opts.flag)} width={tall ? 120 : 104} height={tall ? 120 : 104} alt="" /> : <Seal size={tall ? 120 : 104} />}
        <div style={{ display: "flex", fontFamily: "Fraunces", fontWeight: 700, fontSize: opts.headline ? (tall ? 96 : 84) : tall ? 132 : 120, letterSpacing: -3, lineHeight: 1 }}>
          {opts.headline ?? "Prighy"}
        </div>
      </div>
      <div style={{ display: "flex", fontFamily: "Fraunces", fontStyle: "italic", fontSize: tall ? 46 : 42, color: "#4a4238", marginTop: 28, lineHeight: 1.25, maxWidth: 1000 }}>
        {opts.sub ?? "Only good things happening in the world. Real stories, linked to their sources, from every continent."}
      </div>
      <div style={{ display: "flex", marginTop: "auto", alignItems: "center", justifyContent: "space-between" }}>
        <BountyTag />
        <span style={{ fontSize: 26, color: ACCENT, fontWeight: 600 }}>Prighy</span>
      </div>
    </div>,
    size,
  );
}

export function receiptsText(s: Story): string {
  const parts = [`${s.receipts.outlets} ${s.receipts.outlets === 1 ? "outlet" : "outlets"}`];
  if (s.receipts.primarySources.length) parts.push("primary source");
  if (s.origin === "community") parts.push("community");
  return parts.join(" · ");
}

/** Per-story card: category, clamped headline, flag, source, receipts badge. */
export async function storyImage(s: Story, size = WIDE) {
  const c = CATEGORY_STYLES[s.category];
  const tall = size.height > 700;
  const len = s.title.length;
  const fs = len > 110 ? 50 : len > 80 ? 58 : len > 50 ? 66 : 76;
  return render(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: PAPER, color: INK, fontFamily: "Inter" }}>
      <div style={{ display: "flex", height: tall ? 150 : 120, background: c.tint, alignItems: "center", justifyContent: "space-between", padding: "0 64px", borderBottom: `3px solid ${c.color}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, color: c.color, fontWeight: 600, fontSize: 30, letterSpacing: 5, textTransform: "uppercase" }}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={c.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={c.icon} />
          </svg>
          {c.label}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, color: INK }}>
          <img src={flagSrc(s.country)} width={60} height={60} alt="" />
          <span>{countryName(s.country)}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: tall ? "56px 64px 48px" : "40px 64px 40px" }}>
        <div
          style={{
            display: "block",
            fontFamily: "Fraunces",
            fontWeight: 700,
            fontSize: tall ? fs + 6 : fs,
            lineHeight: 1.12,
            letterSpacing: -1,
            paddingBottom: 14,
            lineClamp: tall ? 5 : 3,
            overflow: "hidden",
          }}
        >
          {s.title}
        </div>
        <div style={{ display: "flex", marginTop: "auto", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span style={{ fontSize: 28, color: MUTED }}>{s.source}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10, border: `2px solid ${RULE}`, background: "#fffaf0", borderRadius: 999, padding: "8px 20px", fontSize: 26, fontWeight: 600 }}>
              <Check />
              {receiptsText(s)}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Seal size={52} />
              <span style={{ fontFamily: "Fraunces", fontWeight: 700, fontSize: 36 }}>Prighy</span>
            </div>
            <span style={{ fontSize: 22, color: MUTED }}>a poidh bounty #1627 build</span>
          </div>
        </div>
      </div>
    </div>,
    size,
  );
}

/** Square splash icon for Farcaster (200x200) and app icon sizes. */
export async function iconImage(px: number) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PAPER }}>
      <Seal size={Math.round(px * 0.8)} />
    </div>,
    { width: px, height: px },
  );
}
