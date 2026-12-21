import { SubmitForm } from "@/components/SubmitForm";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Submit good news",
  description: "Seen something genuinely good happen? Send us the link. It goes through the same gate as every story, and you get a public verdict with receipts.",
  path: "/submit",
  fcImage: "/og/p/submit/fc.png",
  button: "Submit good news",
});

export default function Submit() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">Submit good news</h1>
      <p className="mt-3 text-lg text-ink-2">
        Paste a link to a news story about something good that happened in the last 7 days. No account needed. Within the hour it goes through the same
        fail-closed gate as everything else, and the verdict, with receipts, is posted publicly on GitHub.
      </p>
      <div className="mt-8">
        <SubmitForm />
      </div>
      <section className="mt-10 text-sm text-ink-2" aria-labelledby="what">
        <h2 id="what" className="font-serif text-xl font-semibold text-ink">What gets in</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>A real event that already happened, reported by a news outlet, published in the last 7 days.</li>
          <li>Genuinely good: not PR, product launches, celebrity gestures, sponsored posts or viral anecdotes nobody can check.</li>
          <li>No PR wires, content farms or clickbait headlines.</li>
        </ul>
      </section>
    </div>
  );
}
