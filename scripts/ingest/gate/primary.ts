const PRIMARY_HOSTS = [
  "doi.org", "who.int", "un.org", "nature.com", "science.org", "thelancet.com", "nejm.org", "arxiv.org",
  "biorxiv.org", "medrxiv.org", "pubmed.ncbi.nlm.nih.gov", "ncbi.nlm.nih.gov", "cell.com", "pnas.org", "plos.org",
  "bmj.com", "jamanetwork.com", "sciencedirect.com", "springer.com", "wiley.com",
  // recognized NGOs and multilaterals
  "unicef.org", "unhcr.org", "wfp.org", "fao.org", "unep.org", "undp.org", "unesco.org", "worldbank.org", "ifrc.org",
  "icrc.org", "redcross.org", "msf.org", "doctorswithoutborders.org", "oxfam.org", "savethechildren.org", "care.org",
  "gavi.org", "theglobalfund.org", "gatesfoundation.org", "iucn.org", "wwf.org", "worldwildlife.org", "panda.org",
  "conservation.org", "nature.org", "wcs.org", "audubon.org", "rspb.org.uk", "birdlife.org", "oceanconservancy.org",
  "amnesty.org", "hrw.org", "givedirectly.org", "habitat.org", "rotary.org", "trees.org", "edf.org", "nrdc.org",
];

const ACADEMIC_GOV = /(^|\.)(gov|edu|mil)(\.[a-z]{2})?$|(^|\.)(ac|gob|go|govt|gouv)\.[a-z]{2}$|(^|\.)europa\.eu$|(^|\.)int$/i;

export function isPrimaryHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  if (ACADEMIC_GOV.test(h)) return true;
  return PRIMARY_HOSTS.some((p) => h === p || h.endsWith(`.${p}`));
}

/** Extract outbound primary-source links from article HTML. Never stores article text. */
export function extractPrimarySources(html: string, pageUrl: string): string[] {
  let pageHost = "";
  try {
    pageHost = new URL(pageUrl).hostname.replace(/^www\./, "");
  } catch {
    /* ignore */
  }
  const out = new Set<string>();
  const re = /href\s*=\s*["']([^"'#\s]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.size < 8) {
    let u: URL;
    try {
      u = new URL(m[1], pageUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (host === pageHost) continue;
    if (!isPrimaryHost(host)) continue;
    // skip generic homepage / share links
    if (u.pathname.length < 2 && host !== "doi.org") continue;
    if (/share|intent|login|subscribe/i.test(u.pathname)) continue;
    u.hash = "";
    out.add(u.toString());
  }
  return [...out];
}
