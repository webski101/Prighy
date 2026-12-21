const TRACKING = /^(utm_|mc_|pk_|hsa_|oly_|vero_|_hs|ga_)|^(fbclid|gclid|dclid|msclkid|yclid|igshid|ref|ref_src|ref_url|cmpid|ocid|sr_share|smid|cid|src|source|feature|share|via|mbid|rss|at_medium|at_campaign|s_cid|guccounter|amp)$/i;

/** Canonical URL: https, no www, no tracking params, no fragment, no trailing slash. */
export function canonicalUrl(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return raw.trim();
  }
  u.protocol = "https:";
  u.hostname = u.hostname.toLowerCase().replace(/^(www\d?|m|amp|mobile)\./, "");
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  let path = u.pathname.replace(/\/amp\/?$/, "/").replace(/\/+$/, "");
  if (!path) path = "";
  const qs = u.searchParams.toString();
  return `https://${u.hostname}${u.port ? `:${u.port}` : ""}${path}${qs ? `?${qs}` : ""}`;
}

const TWO_LEVEL = new Set(
  "co.uk org.uk ac.uk gov.uk me.uk ltd.uk plc.uk net.uk com.au net.au org.au edu.au gov.au co.nz org.nz govt.nz ac.nz co.za org.za gov.za ac.za com.ng gov.ng org.ng co.ke or.ke go.ke ac.ke com.br gov.br org.br com.ar gob.ar com.mx gob.mx co.in gov.in org.in ac.in nic.in co.jp or.jp go.jp ac.jp co.kr go.kr or.kr com.sg gov.sg edu.sg com.my gov.my com.ph gov.ph com.pk gov.pk com.bd gov.bd com.np com.tr gov.tr com.eg gov.eg co.il gov.il ac.il com.cn gov.cn edu.cn com.tw gov.tw com.hk gov.hk co.id go.id ac.id co.th go.th ac.th com.vn gov.vn com.co gov.co com.pe gob.pe com.ec gob.ec co.tz go.tz co.ug go.ug com.gh gov.gh co.zw co.zm com.et gov.et co.rw gov.rw com.ua gov.ua com.pl gov.pl edu.pl".split(" "),
);

/** eTLD+1 using a small built-in public-suffix list (good enough for counting outlets). */
export function registrableDomain(hostOrUrl: string): string {
  let host = hostOrUrl;
  try {
    if (hostOrUrl.includes("/")) host = new URL(hostOrUrl).hostname;
  } catch {
    /* keep as-is */
  }
  host = host.toLowerCase().replace(/^www\d?\./, "").replace(/\.$/, "");
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  if (TWO_LEVEL.has(last2)) return parts.slice(-3).join(".");
  return last2;
}
