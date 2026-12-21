import { WorldExplorer } from "@/components/WorldExplorer";
import { getCountryCounts } from "@/lib/data";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "The world, in good news",
  description: "A globe of good news, colored by how many verified positive stories each country had in the last 30 days. Spin it to discover somewhere new.",
  path: "/world",
  fcImage: "/og/p/world/fc.png",
  button: "Spin the globe",
});

export default function World() {
  const counts = getCountryCounts();
  const n = Object.keys(counts).length;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8">
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">The world, in good news</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-2">
        {n} countries with verified good news in the last 30 days. Deeper color means more stories. We rotate our search toward places that rarely make
        international headlines.
      </p>
      <div className="mt-8">
        <WorldExplorer counts={counts} />
      </div>
    </div>
  );
}
