"use client";

import { useState } from "react";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "done"; issueUrl: string; number: number } | { kind: "error"; message: string };

export function SubmitForm() {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: form.get("url"), note: form.get("note"), website: form.get("website") }),
      });
      const data = (await res.json()) as { issueUrl?: string; number?: number; error?: string };
      if (!res.ok || !data.issueUrl) throw new Error(data.error || `Something went wrong (${res.status})`);
      setState({ kind: "done", issueUrl: data.issueUrl, number: data.number! });
    } catch (err) {
      setState({ kind: "error", message: (err as Error).message });
    }
  }

  if (state.kind === "done") {
    return (
      <div role="status" className="rounded-2xl border border-rule bg-card p-6">
        <p className="font-serif text-2xl font-semibold">Thank you 🌱</p>
        <p className="mt-2 text-ink-2">
          Your link is in the queue as{" "}
          <a href={state.issueUrl} className="font-semibold underline hover:text-accent">submission #{state.number}</a>. The next hourly run will check it
          and post the verdict and receipts there.
        </p>
        <button type="button" onClick={() => setState({ kind: "idle" })} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-ink px-5 font-medium hover:bg-ink hover:text-paper">
          Submit another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-rule bg-card p-5">
      <label className="block font-medium" htmlFor="url">Link to the story</label>
      <input
        id="url"
        name="url"
        type="url"
        required
        inputMode="url"
        placeholder="https://…"
        className="mt-2 w-full rounded-xl border border-rule bg-paper px-3 py-3 text-base"
      />
      <label className="mt-4 block font-medium" htmlFor="note">Why it&apos;s good <span className="font-normal text-muted">(optional)</span></label>
      <textarea id="note" name="note" maxLength={500} rows={3} className="mt-2 w-full rounded-xl border border-rule bg-paper px-3 py-3 text-base" />
      {/* honeypot: humans never see or fill this */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button
        type="submit"
        disabled={state.kind === "sending"}
        className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 font-semibold text-accent-ink disabled:opacity-60"
      >
        {state.kind === "sending" ? "Sending…" : "Submit for review"}
      </button>
      {state.kind === "error" && <p role="alert" className="mt-3 text-sm font-medium text-accent">{state.message}</p>}
      <p className="mt-3 text-xs text-muted">Submissions are public GitHub issues. Don&apos;t include personal information.</p>
    </form>
  );
}
