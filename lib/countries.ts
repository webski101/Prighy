export type Continent = "AF" | "AS" | "EU" | "NA" | "SA" | "OC";

export const CONTINENT_NAMES: Record<Continent, string> = {
  AF: "Africa",
  AS: "Asia",
  EU: "Europe",
  NA: "North America",
  SA: "South America",
  OC: "Oceania",
};

export interface Country {
  iso: string;
  name: string;
  continent: Continent;
  /** GDELT sourcecountry name: full English name, lowercase, no spaces (GDELT uses FIPS-derived names, not ISO codes) */
  gdelt: string;
  /** countries that rarely make international headlines get a rotation boost */
  quiet?: boolean;
}

// [iso2, name, continent, quiet?, gdelt override]
const RAW: [string, string, Continent, 0 | 1, string?][] = [
  ["DZ", "Algeria", "AF", 1], ["AO", "Angola", "AF", 1], ["BJ", "Benin", "AF", 1], ["BW", "Botswana", "AF", 1],
  ["BF", "Burkina Faso", "AF", 1], ["BI", "Burundi", "AF", 1], ["CM", "Cameroon", "AF", 1], ["CV", "Cape Verde", "AF", 1],
  ["TD", "Chad", "AF", 1], ["CD", "DR Congo", "AF", 1, "democraticrepublicofthecongo"], ["CI", "Côte d'Ivoire", "AF", 1, "ivorycoast"],
  ["EG", "Egypt", "AF", 0], ["ET", "Ethiopia", "AF", 1], ["GA", "Gabon", "AF", 1], ["GM", "Gambia", "AF", 1, "thegambia"],
  ["GH", "Ghana", "AF", 1], ["GN", "Guinea", "AF", 1], ["KE", "Kenya", "AF", 0], ["LS", "Lesotho", "AF", 1],
  ["LR", "Liberia", "AF", 1], ["MG", "Madagascar", "AF", 1], ["MW", "Malawi", "AF", 1], ["ML", "Mali", "AF", 1],
  ["MR", "Mauritania", "AF", 1], ["MU", "Mauritius", "AF", 1], ["MA", "Morocco", "AF", 1], ["MZ", "Mozambique", "AF", 1],
  ["NA", "Namibia", "AF", 1], ["NE", "Niger", "AF", 1], ["NG", "Nigeria", "AF", 0], ["RW", "Rwanda", "AF", 1],
  ["SN", "Senegal", "AF", 1], ["SL", "Sierra Leone", "AF", 1], ["SO", "Somalia", "AF", 1], ["ZA", "South Africa", "AF", 0],
  ["SS", "South Sudan", "AF", 1], ["SD", "Sudan", "AF", 1], ["TZ", "Tanzania", "AF", 1], ["TG", "Togo", "AF", 1],
  ["TN", "Tunisia", "AF", 1], ["UG", "Uganda", "AF", 1], ["ZM", "Zambia", "AF", 1], ["ZW", "Zimbabwe", "AF", 1],
  ["AF", "Afghanistan", "AS", 1], ["AM", "Armenia", "AS", 1], ["AZ", "Azerbaijan", "AS", 1], ["BD", "Bangladesh", "AS", 1],
  ["BT", "Bhutan", "AS", 1], ["KH", "Cambodia", "AS", 1], ["CN", "China", "AS", 0], ["GE", "Georgia", "AS", 1],
  ["IN", "India", "AS", 0], ["ID", "Indonesia", "AS", 0], ["IR", "Iran", "AS", 0], ["IQ", "Iraq", "AS", 1],
  ["IL", "Israel", "AS", 0], ["JP", "Japan", "AS", 0], ["JO", "Jordan", "AS", 1], ["KZ", "Kazakhstan", "AS", 1],
  ["KG", "Kyrgyzstan", "AS", 1], ["LA", "Laos", "AS", 1], ["LB", "Lebanon", "AS", 1], ["MY", "Malaysia", "AS", 1],
  ["MV", "Maldives", "AS", 1], ["MN", "Mongolia", "AS", 1], ["MM", "Myanmar", "AS", 1, "burma"], ["NP", "Nepal", "AS", 1],
  ["OM", "Oman", "AS", 1], ["PK", "Pakistan", "AS", 0], ["PS", "Palestine", "AS", 1, "westbank"], ["PH", "Philippines", "AS", 0],
  ["QA", "Qatar", "AS", 1], ["SA", "Saudi Arabia", "AS", 0], ["SG", "Singapore", "AS", 0], ["KR", "South Korea", "AS", 0],
  ["LK", "Sri Lanka", "AS", 1], ["TW", "Taiwan", "AS", 0], ["TJ", "Tajikistan", "AS", 1], ["TH", "Thailand", "AS", 0],
  ["TL", "Timor-Leste", "AS", 1, "easttimor"], ["TR", "Türkiye", "AS", 0, "turkey"], ["TM", "Turkmenistan", "AS", 1],
  ["AE", "United Arab Emirates", "AS", 0], ["UZ", "Uzbekistan", "AS", 1], ["VN", "Vietnam", "AS", 1], ["YE", "Yemen", "AS", 1],
  ["AL", "Albania", "EU", 1], ["AT", "Austria", "EU", 0], ["BY", "Belarus", "EU", 1], ["BE", "Belgium", "EU", 0],
  ["BA", "Bosnia and Herzegovina", "EU", 1], ["BG", "Bulgaria", "EU", 1], ["HR", "Croatia", "EU", 1], ["CY", "Cyprus", "EU", 1],
  ["CZ", "Czechia", "EU", 0, "czechrepublic"], ["DK", "Denmark", "EU", 0], ["EE", "Estonia", "EU", 1], ["FI", "Finland", "EU", 0],
  ["FR", "France", "EU", 0], ["DE", "Germany", "EU", 0], ["GR", "Greece", "EU", 0], ["HU", "Hungary", "EU", 0],
  ["IS", "Iceland", "EU", 1], ["IE", "Ireland", "EU", 0], ["IT", "Italy", "EU", 0], ["XK", "Kosovo", "EU", 1],
  ["LV", "Latvia", "EU", 1], ["LT", "Lithuania", "EU", 1], ["LU", "Luxembourg", "EU", 1], ["MT", "Malta", "EU", 1],
  ["MD", "Moldova", "EU", 1], ["ME", "Montenegro", "EU", 1], ["NL", "Netherlands", "EU", 0], ["MK", "North Macedonia", "EU", 1, "macedonia"],
  ["NO", "Norway", "EU", 0], ["PL", "Poland", "EU", 0], ["PT", "Portugal", "EU", 0], ["RO", "Romania", "EU", 1],
  ["RU", "Russia", "EU", 0], ["RS", "Serbia", "EU", 1], ["SK", "Slovakia", "EU", 1], ["SI", "Slovenia", "EU", 1],
  ["ES", "Spain", "EU", 0], ["SE", "Sweden", "EU", 0], ["CH", "Switzerland", "EU", 0], ["UA", "Ukraine", "EU", 0],
  ["GB", "United Kingdom", "EU", 0],
  ["BS", "Bahamas", "NA", 1, "thebahamas"], ["BZ", "Belize", "NA", 1], ["CA", "Canada", "NA", 0], ["CR", "Costa Rica", "NA", 1],
  ["CU", "Cuba", "NA", 1], ["DO", "Dominican Republic", "NA", 1], ["SV", "El Salvador", "NA", 1], ["GT", "Guatemala", "NA", 1],
  ["HT", "Haiti", "NA", 1], ["HN", "Honduras", "NA", 1], ["JM", "Jamaica", "NA", 1], ["MX", "Mexico", "NA", 0],
  ["NI", "Nicaragua", "NA", 1], ["PA", "Panama", "NA", 1], ["TT", "Trinidad and Tobago", "NA", 1], ["US", "United States", "NA", 0],
  ["PR", "Puerto Rico", "NA", 1],
  ["AR", "Argentina", "SA", 0], ["BO", "Bolivia", "SA", 1], ["BR", "Brazil", "SA", 0], ["CL", "Chile", "SA", 1],
  ["CO", "Colombia", "SA", 1], ["EC", "Ecuador", "SA", 1], ["GY", "Guyana", "SA", 1], ["PY", "Paraguay", "SA", 1],
  ["PE", "Peru", "SA", 1], ["SR", "Suriname", "SA", 1], ["UY", "Uruguay", "SA", 1], ["VE", "Venezuela", "SA", 1],
  ["AU", "Australia", "OC", 0], ["FJ", "Fiji", "OC", 1], ["KI", "Kiribati", "OC", 1], ["NZ", "New Zealand", "OC", 0],
  ["PG", "Papua New Guinea", "OC", 1], ["WS", "Samoa", "OC", 1], ["SB", "Solomon Islands", "OC", 1], ["TO", "Tonga", "OC", 1],
  ["VU", "Vanuatu", "OC", 1],
];

export const COUNTRIES: Country[] = RAW.map(([iso, name, continent, quiet, gdelt]) => ({
  iso,
  name,
  continent,
  quiet: quiet === 1,
  gdelt: gdelt ?? name.toLowerCase().replace(/[^a-z]/g, ""),
}));

export const COUNTRY_BY_ISO: Record<string, Country> = Object.fromEntries(COUNTRIES.map((c) => [c.iso, c]));

export function countryName(iso: string | null | undefined): string {
  if (!iso) return "Worldwide";
  return COUNTRY_BY_ISO[iso]?.name ?? iso;
}

export function continentOf(iso: string | null | undefined): Continent | null {
  if (!iso) return null;
  return COUNTRY_BY_ISO[iso]?.continent ?? null;
}

/** Regional-indicator flag emoji for an ISO-3166 alpha-2 code; globe for worldwide. */
export function flag(iso: string | null | undefined): string {
  if (!iso || !/^[A-Z]{2}$/.test(iso)) return "🌍";
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Adjectives, cities and states that pin a headline to a country when its name isn't spelled out. */
const PLACES: Record<string, string> = {
  AU: "australian|outback|queensland|tasmania|sydney|melbourne", BD: "bangladeshi|dhaka", BE: "belgian|brussels|flanders", BO: "bolivian", BR: "brazilian|amazonas|sao paulo",
  CA: "canadian|ontario|quebec|british columbia|toronto|vancouver", CH: "swiss|zurich", CL: "chilean", CN: "chinese|beijing|shanghai", CO: "colombian|bogota|orinoco",
  CZ: "czech|prague", DE: "german|berlin|munich", DK: "danish|copenhagen", EC: "ecuadorian|galapagos", EG: "egyptian|cairo", ES: "spanish|barcelona|madrid",
  FI: "finnish|helsinki", FR: "french|paris", GB: "uk|u\\.k\\.|britain|british|england|english|scotland|scottish|wales|welsh|london", GH: "ghanaian", GR: "greek|athens",
  ID: "indonesian|sumatra|borneo|jakarta|bali", IE: "irish|dublin", IN: "indian|mumbai|delhi|kerala|bengaluru", IT: "italian|rome|venice|milan", JP: "japanese|tokyo|kyoto",
  KE: "kenyan|nairobi", KR: "south korean|seoul", LK: "sri lankan", MX: "mexican|oaxaca|yucatan", MY: "malaysian", NG: "nigerian|lagos", NL: "dutch|amsterdam",
  NO: "norwegian|oslo", NP: "nepali|nepalese|kathmandu", NZ: "maori|auckland|wellington", PE: "peruvian|lima", PH: "filipino|philippine|manila", PK: "pakistani|karachi",
  PL: "polish|warsaw", PS: "palestinian|gaza", PT: "portuguese|lisbon", RW: "rwandan", SE: "swedish|stockholm", SN: "senegalese", TH: "thai|bangkok", TR: "turkish|istanbul",
  TZ: "tanzanian|zanzibar", UA: "ukrainian|kyiv", UG: "ugandan", VN: "vietnamese|hanoi", ZA: "south african|cape town",
  US: "u\\.s\\.|usa|us|american|americans|alabama|alaska|arizona|california|colorado|florida|hawaii|illinois|iowa|kansas|kentucky|louisiana|maryland|massachusetts|michigan|minnesota|missouri|montana|nevada|new jersey|new york|north carolina|ohio|oklahoma|oregon|pennsylvania|tennessee|texas|utah|vermont|wisconsin|wyoming|chicago|seattle",
};
const plain = (t: string) => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const matcher = (alts: string, flags = "i") => new RegExp(`(^|[^\\p{L}])(${alts})(?![\\p{L}])`, `${flags}u`);
const NAME_RE = COUNTRIES.map((c) => [c.iso, matcher(plain(c.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))] as const);
const PLACE_RE = Object.entries(PLACES).map(([iso, alts]) => [iso, matcher(alts)] as const);
/** "us" the pronoun is not a country: only the capitalised form counts. */
const US_PRONOUN = /\bus\b/g;

/** Match a country by name, adjective, city or state inside free text (used by the rules-only judge). Earliest mention wins. */
export function findCountryInText(text: string): string | null {
  const t = plain(text).replace(US_PRONOUN, " ").replace(/\p{L}+-(sized?|based)\b/giu, " "); // "Belgium-sized" and "UK-based" say nothing about where
  let best: { iso: string; at: number } | null = null;
  for (const [iso, re] of [...NAME_RE, ...PLACE_RE]) {
    const m = re.exec(t);
    if (m && (!best || m.index < best.at)) best = { iso, at: m.index };
  }
  return best?.iso ?? null;
}
