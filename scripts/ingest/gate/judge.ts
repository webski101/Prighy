import { CATEGORIES, MANUFACTURED, type Category, type Manufactured, type PassItOn } from "../../../lib/types";
import { COUNTRY_BY_ISO } from "../../../lib/countries";
import { log } from "../log";

const ENDPOINT = "https://models.github.ai/inference/chat/completions";
const CATALOG = "https://models.github.ai/catalog/models";
const FALLBACKS = ["openai/gpt-4.1-mini", "openai/gpt-4.1-nano", "openai/gpt-4o-mini", "openai/gpt-5-mini", "openai/gpt-5-nano"];

export const BATCH_SIZE = 15;
export const MAX_CALLS = 12;
export const MIN_CONFIDENCE = 0.7;

export interface JudgeInput {
  id: string;
  title: string;
  source: string;
  domain: string;
  publishedAt: string;
  snippet: string;
}

export interface JudgeVerdict {
  id: string;
  is_real_event: boolean;
  is_positive: boolean;
  manufactured: Manufactured;
  category: Category;
  country: string | null;
  summary: string;
  confidence: number;
  pass_it_on: PassItOn;
}

export interface Judge {
  model: string;
  calls: number;
  judge(items: JudgeInput[]): Promise<Map<string, JudgeVerdict>>;
  ask(system: string, user: string, schema: object): Promise<unknown>;
}

const SYSTEM = `You are the fact-minded editor of "Proof of Good", a news site that only publishes real, verifiable good news.
For each item decide, conservatively:
- is_real_event: a concrete thing that actually happened (not an opinion piece, quiz, explainer, roundup, advice column, product review, or prediction).
- is_positive: the event itself is genuinely good for people, animals or the planet (not merely "less bad", not a tragedy with a silver lining).
- manufactured: "none" unless it is corporate_pr (company praising itself), product_launch, celebrity (celebrity gesture as the main point), sponsored, astroturf, or unverifiable_viral (anonymous social-media anecdote with no named people/places).
- category: one of ${CATEGORIES.join(", ")}.
- country: ISO-3166 alpha-2 code of where it happened (not where the outlet is), or null if global/unclear.
- summary: at most 25 words, plain and factual, written in your own words. Never copy phrases from the headline or snippet.
- confidence: 0..1 that all of the above is right and the story is real and positive.
- pass_it_on: {title (<=60 chars), description}: ONE safe, legal, local action a reader could do today, inspired by the story. It must never involve children/minors, danger, strangers' private information, trespassing, or sending money to strangers. The description must end with exactly "pics or it didn't happen".
Return JSON: {"items":[...]} with one entry per input id, same ids.`;

function schemaFor() {
  return {
    name: "verdicts",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "is_real_event", "is_positive", "manufactured", "category", "country", "summary", "confidence", "pass_it_on"],
            properties: {
              id: { type: "string" },
              is_real_event: { type: "boolean" },
              is_positive: { type: "boolean" },
              manufactured: { type: "string", enum: [...MANUFACTURED] },
              category: { type: "string", enum: [...CATEGORIES] },
              country: { type: ["string", "null"] },
              summary: { type: "string" },
              confidence: { type: "number" },
              pass_it_on: {
                type: "object",
                additionalProperties: false,
                required: ["title", "description"],
                properties: { title: { type: "string" }, description: { type: "string" } },
              },
            },
          },
        },
      },
    },
  };
}

const UNSAFE_ACTION = /\b(child|children|kid|kids|minor|minors|teen|teens|school ?girl|school ?boy|baby|babies|address|phone number|home address|wire|venmo|cashapp|paypal|send money|crypto|bank details|trespass|climb|jump|fire|weapon|drive fast)\b/i;

/** Validate and normalize one verdict; returns null when it is malformed. */
export function sanitizeVerdict(v: unknown): JudgeVerdict | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string") return null;
  if (typeof o.is_real_event !== "boolean" || typeof o.is_positive !== "boolean") return null;
  if (!MANUFACTURED.includes(o.manufactured as Manufactured)) return null;
  if (!CATEGORIES.includes(o.category as Category)) return null;
  const conf = Number(o.confidence);
  if (!Number.isFinite(conf)) return null;
  let country = typeof o.country === "string" ? o.country.toUpperCase().trim() : null;
  if (country && !/^[A-Z]{2}$/.test(country)) country = null;
  if (country === "UK") country = "GB";
  if (country && !COUNTRY_BY_ISO[country]) {
    // keep valid-looking ISO codes we don't have names for; UI falls back to the code
  }
  const summary = String(o.summary ?? "").replace(/\s+/g, " ").trim().split(" ").slice(0, 25).join(" ");
  const p = (o.pass_it_on ?? {}) as Record<string, unknown>;
  let title = String(p.title ?? "").trim().slice(0, 60);
  let description = String(p.description ?? "").replace(/\s+/g, " ").trim();
  const TAIL = "pics or it didn't happen";
  description = description.replace(/[.\s]*pics or it didn['’]t happen[.!]*$/i, "").trim();
  if (!title || !description || UNSAFE_ACTION.test(`${title} ${description}`)) {
    title = "";
    description = "";
  } else {
    description = `${description.replace(/[.\s]+$/, "")}. ${TAIL}`;
  }
  return {
    id: o.id,
    is_real_event: o.is_real_event,
    is_positive: o.is_positive,
    manufactured: o.manufactured as Manufactured,
    category: o.category as Category,
    country,
    summary,
    confidence: Math.max(0, Math.min(1, conf)),
    pass_it_on: { title, description },
  };
}

export function verdictPasses(v: JudgeVerdict): string | null {
  if (!v.is_real_event) return "judge: not a real event";
  if (!v.is_positive) return "judge: not positive";
  if (v.manufactured !== "none") return `judge: manufactured (${v.manufactured})`;
  if (v.confidence < MIN_CONFIDENCE) return `judge: low confidence (${v.confidence.toFixed(2)})`;
  if (!v.summary) return "judge: empty summary";
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pickModel(token: string): Promise<string | null> {
  const wanted = process.env.MODEL || "openai/gpt-4.1-mini";
  try {
    const res = await fetch(CATALOG, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`catalog HTTP ${res.status}`);
    const list = (await res.json()) as { id: string }[];
    const ids = new Set(list.map((m) => m.id));
    if (ids.has(wanted)) return wanted;
    const fb = FALLBACKS.find((m) => ids.has(m));
    log(`judge: model ${wanted} not in catalog, falling back to ${fb ?? "none"}`);
    return fb ?? null;
  } catch (e) {
    log(`judge: catalog check failed (${(e as Error).message}); trying ${wanted} directly`);
    return wanted;
  }
}

/** Returns a GitHub Models judge, or null when no token / no model is available (rules fallback). */
export async function createJudge(): Promise<Judge | null> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    log("judge: GITHUB_TOKEN not set, using rules-only fallback");
    return null;
  }
  const model = await pickModel(token);
  if (!model) return null;

  let calls = 0;
  let schemaMode: "json_schema" | "json_object" = "json_schema";

  async function ask(system: string, user: string, schema: object): Promise<unknown> {
    if (calls >= MAX_CALLS) throw new Error("judge: call budget exhausted");
    for (let attempt = 0; attempt < 3; attempt++) {
      calls++;
      const body = {
        model,
        temperature: 0.1,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: schemaMode === "json_schema" ? { type: "json_schema", json_schema: schema } : { type: "json_object" },
      };
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
      if (res.status === 429 && attempt < 2 && calls < MAX_CALLS) {
        const wait = Number(res.headers.get("retry-after")) || 20 * (attempt + 1);
        log(`judge: 429, waiting ${wait}s`);
        await sleep(Math.min(wait, 60) * 1000);
        continue;
      }
      if (res.status === 400 && schemaMode === "json_schema" && calls < MAX_CALLS) {
        log(`judge: json_schema refused (${(await res.text()).slice(0, 160)}), retrying with json_object`);
        schemaMode = "json_object";
        continue;
      }
      if (!res.ok) throw new Error(`judge HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content ?? "";
      return JSON.parse(content.replace(/^```(json)?|```$/g, "").trim());
    }
    throw new Error("judge: retries exhausted");
  }

  return {
    model,
    get calls() {
      return calls;
    },
    ask,
    async judge(items) {
      const out = new Map<string, JudgeVerdict>();
      for (let i = 0; i < items.length; i += BATCH_SIZE) {
        if (calls >= MAX_CALLS) {
          log(`judge: budget reached, ${items.length - i} items left unjudged`);
          break;
        }
        const batch = items.slice(i, i + BATCH_SIZE);
        const user = JSON.stringify(
          batch.map((b) => ({
            id: b.id,
            headline: b.title,
            outlet: `${b.source} (${b.domain})`,
            published: b.publishedAt.slice(0, 10),
            snippet: b.snippet.slice(0, 400),
          })),
        );
        try {
          const parsed = (await ask(SYSTEM, user, schemaFor())) as { items?: unknown[] };
          for (const raw of parsed.items ?? []) {
            const v = sanitizeVerdict(raw);
            if (v && batch.some((b) => b.id === v.id)) out.set(v.id, v);
          }
        } catch (e) {
          log(`judge: batch failed: ${(e as Error).message}`);
        }
      }
      return out;
    },
  };
}
