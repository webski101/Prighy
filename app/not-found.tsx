import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-16 text-center">
      <p className="text-5xl" aria-hidden="true">🌤️</p>
      <h1 className="mt-4 font-serif text-4xl font-bold">Nothing here, but plenty of good elsewhere</h1>
      <p className="mt-3 text-ink-2">This page doesn&apos;t exist (or the story aged out of our archive).</p>
      <Link href="/" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-accent px-6 font-semibold text-accent-ink">Read today&apos;s edition</Link>
    </div>
  );
}
