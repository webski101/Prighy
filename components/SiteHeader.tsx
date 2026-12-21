import Link from "next/link";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/world", label: "World" },
  { href: "/proven", label: "Proven" },
  { href: "/filtered", label: "Filtered" },
  { href: "/submit", label: "Submit" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 font-serif text-xl font-semibold tracking-tight" aria-label="Prighy, home">
          <Seal />
          <span>Prighy</span>
        </Link>
        <nav aria-label="Main" className="no-scrollbar -mr-4 ml-auto flex overflow-x-auto pr-4">
          {NAV.slice(1).map((n) => (
            <Link key={n.href} href={n.href} className="flex min-h-11 items-center px-2.5 text-sm font-medium text-ink-2 hover:text-accent sm:px-3">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function Seal({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="var(--accent)" />
      <circle cx="16" cy="16" r="11.5" fill="none" stroke="var(--accent-ink)" strokeWidth="1.2" strokeDasharray="2 2" />
      <path d="M10.5 16.5l3.6 3.6 7.4-8" fill="none" stroke="var(--accent-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
