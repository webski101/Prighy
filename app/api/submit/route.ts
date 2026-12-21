import { NextResponse } from "next/server";

const REPO = process.env.GITHUB_REPOSITORY || "webski101/prighy";

function cleanUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try {
    const u = new URL(raw.trim());
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || !h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Creates a GitHub issue labelled "submission". The hourly job judges it with the same gate. */
export async function POST(req: Request) {
  let body: { url?: unknown; note?: unknown; website?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  // honeypot: bots fill every field; pretend success without doing anything
  if (typeof body.website === "string" && body.website.trim()) {
    return NextResponse.json({ issueUrl: `https://github.com/${REPO}/issues`, number: 0 });
  }
  const url = cleanUrl(body.url);
  if (!url) return NextResponse.json({ error: "Please paste a full public link starting with https://" }, { status: 400 });
  const note = typeof body.note === "string" ? body.note.replace(/[<>@]/g, "").slice(0, 500).trim() : "";

  const token = process.env.GH_ISSUES_TOKEN;
  if (!token) return NextResponse.json({ error: "Submissions are not configured yet. Please try again later." }, { status: 503 });

  const host = new URL(url).hostname.replace(/^www\./, "");
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "prighy",
    },
    body: JSON.stringify({
      title: `Submission: ${host}`,
      labels: ["submission"],
      body: [
        url,
        "",
        note ? `> ${note.replace(/\n/g, "\n> ")}` : "_No note._",
        "",
        "---",
        "Submitted anonymously via Prighy. The hourly job runs this link through the same gate as every story and replies here with the verdict and receipts.",
      ].join("\n"),
    }),
  });
  if (!res.ok) {
    return NextResponse.json({ error: "Could not queue your submission right now. Please try again in a minute." }, { status: 502 });
  }
  const issue = (await res.json()) as { html_url: string; number: number };
  return NextResponse.json({ issueUrl: issue.html_url, number: issue.number });
}
