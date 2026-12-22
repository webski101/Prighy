import { CATEGORIES, MANUFACTURED, type Category, type Manufactured, type PassItOn } from "../../../lib/types";
import { COUNTRY_BY_ISO } from "../../../lib/countries";
import { log } from "../log";

/**
 * Providers, in order:
 *  1. Any OpenAI-compatible endpoint: LLM_API_KEY (+ LLM_BASE_URL, default Vercel AI Gateway).
 *  2. GitHub Models with GITHUB_TOKEN (the original design; GitHub retired the service on 2026-07-30,
 *     so this is probed and skipped when it doesn't answer with JSON).
 * With neither, the pipeline uses the rules-only fallback.
 */
interface Provider {
  name: string;
  chat: string;
  catalog: string;
  token: string;
  parseCatalog: (j: unknown) => string[];
}

/** Which service a key belongs to, from its public prefix. Never logs the key itself. */
export function describeKey(key: string): { kind: string; base: string | null } {
  if (key.startsWith("vck_")) return { kind: "Vercel AI Gateway key", base: "https://ai-gateway.vercel.sh/v1" };
  if (/^(AIza|AQ\.)/.test(key)) return { kind: "Google Gemini key", base: "https://generativelanguage.googleapis.com/v1beta/openai" };
  if (key.startsWith("sk-or-")) return { kind: "OpenRouter key", base: "https://openrouter.ai/api/v1" };
  if (key.startsWith("sk-ant-")) return { kind: "Anthropic key (not supported: use an AI Gateway or OpenAI key)", base: null };
  if (key.startsWith("sk-")) return { kind: "OpenAI key", base: "https://api.openai.com/v1" };
  if (/^vc[a-z]_/.test(key)) return { kind: "Vercel account token, not an AI Gateway key", base: null };
  if (/^(ghp_|github_pat_)/.test(key)) return { kind: "GitHub token, not an LLM key", base: null };
  return { kind: "unrecognised key format", base: null };
}

function providers(): Provider[] {
  const out: Provider[] = [];
  // pasted secrets often pick up quotes, spaces or a trailing newline
  const key = (process.env.LLM_API_KEY ?? "").trim().replace(/^["']|["']$/g, "");
  if (key) {
    const { kind, base: guessed } = describeKey(key);
    log(`judge: LLM_API_KEY looks like: ${kind}`);
    const base = (process.env.LLM_BASE_URL || guessed || "https://ai-gateway.vercel.sh/v1").replace(/\/$/, "");
    out.push({
      name: new URL(base).hostname,
      chat: `${base}/chat/completions`,
      catalog: `${base}/models`,
      token: key,
      parseCatalog: (j) => ((j as { data?: { id: string }[] }).data ?? []).map((m) => m.id.replace(/^models\//, "")),
    });
  }
  if (process.env.GITHUB_TOKEN) {
    out.push({
      name: "github-models",
      chat: "https://models.github.ai/inference/chat/completions",
      catalog: "https://models.github.ai/catalog/models",
      token: process.env.GITHUB_TOKEN,
      parseCatalog: (j) => (Array.isArray(j) ? (j as { id: string }[]).map((m) => m.id) : []),
    });
  }
  return out;
}
const FALLBACKS = ["openai/gpt-4.1-mini", "openai/gpt-4.1-nano", "openai/gpt-4o-mini", "openai/gpt-5-mini", "openai/gpt-5-nano"];

export const BATCH_SIZE = 15;
export const MAX_CALLS = 12;
/** Stop asking after this long, so a slow provider can't run the job into its time limit. Unjudged items wait for the next run. */
const JUDGE_BUDGET_MS = 9 * 60_000;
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
  /** the model that gave this verdict */
  model?: string;
}

export interface Judge {
  model: string;
  calls: number;
  judge(items: JudgeInput[]): Promise<Map<string, JudgeVerdict>>;
  ask(system: string, user: string, schema: object): Promise<unknown>;
}

const SYSTEM = `You are the fact-minded editor of "Prighy", a news site that only publishes real, verifiable good news.
For each item decide, conservatively:
- is_real_event: a concrete thing that actually happened (not an opinion piece, quiz, explainer, roundup, advice column, product review, or prediction).
- is_positive: the event itself is genuinely good for people, animals or the planet (not merely "less bad", not a tragedy with a silver lining). Judge it as a reader sees the headline: if the main news is harm, decline, danger, a risk or a threat, answer false even when the article mentions a bright side (e.g. "One of the biggest ozone holes in 50 years", "AI can predict your risk of death").
- manufactured: "none" unless it is corporate_pr (company praising itself), product_launch, celebrity (celebrity gesture as the main point), sponsored, astroturf, or unverifiable_viral (anonymous social-media anecdote with no named people/places).
- category: one of ${CATEGORIES.join(", ")}.
- country: ISO-3166 alpha-2 code of where it happened (not where the outlet is), or null if global/unclear.
- summary: always in English, even when the headline is not; at most 25 words, plain and factual, written in your own words. Never copy phrases from the headline or snippet.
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

/** Verdicts from the rules or from a "lite" model are provisional: a stronger model re-checks them when one is available. */
export function isProvisional(judgedBy: string, model: string): boolean {
  if (judgedBy === "rules") return true;
  return /-lite\b/.test(judgedBy) && !/-lite\b/.test(model);
}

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

/** Models this provider can serve us, best first. Empty = provider unusable. */
async function pickModels(p: Provider): Promise<string[]> {
  let res: Response;
  try {
    res = await fetch(p.catalog, { headers: { Authorization: `Bearer ${p.token}`, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    log(`judge: ${p.name} catalog unreachable (${(e as Error).message})`);
    return [];
  }
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    log(`judge: ${p.name} catalog did not return JSON (HTTP ${res.status}: ${text.slice(0, 40).trim()}): provider unavailable`);
    return [];
  }
  if (!res.ok) {
    log(`judge: ${p.name} refused the key: HTTP ${res.status} ${text.replace(/\s+/g, " ").slice(0, 200)}`);
    return [];
  }
  const models = rankModels(p.parseCatalog(json), process.env.MODEL);
  if (!models.length) log(`judge: no suitable model in the ${p.name} catalog`);
  return models;
}

/**
 * Models to try, best first: the configured one, then small OpenAI models, then stable Gemini Flash
 * (newest first). The spares take over when a model's quota runs out. Flash-Lite is left out: it waved through
 * bad news and politics, and it is better for headlines to wait an hour for a stronger model.
 */
export function rankModels(ids: string[], wanted?: string): string[] {
  const has = new Set(ids);
  // OpenAI itself lists bare ids ("gpt-4.1-mini"), gateways list "openai/gpt-4.1-mini"
  const named = [wanted, ...FALLBACKS].filter((m): m is string => !!m).flatMap((m) => [m, m.replace(/^openai\//, "")]).filter((m) => has.has(m));
  if (named.length) return [...new Set(named)].slice(0, 5);
  const gemini = ids
    .map((id) => /^gemini-(\d+(?:\.\d+)?)-flash$/.exec(id))
    .filter((m): m is RegExpExecArray => !!m)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .map((m) => m[0]);
  return [...gemini, ...(has.has("gemini-flash-latest") ? ["gemini-flash-latest"] : [])].slice(0, 6);
}

/** Returns an LLM judge, or null when no provider is configured or reachable (rules fallback). */
export async function createJudge(): Promise<Judge | null> {
  let provider: Provider | null = null;
  let models: string[] = [];
  for (const p of providers()) {
    models = await pickModels(p);
    if (models.length) {
      provider = p;
      break;
    }
  }
  if (!provider || !models.length) {
    log("judge: no LLM provider available, using rules-only fallback");
    return null;
  }
  const { chat: ENDPOINT, token } = provider;
  let model = models[0];
  log(`judge: using ${model} via ${provider.name}; spares: ${models.slice(1).join(", ") || "none"}`);
  const nextModel = (why: string) => {
    const next = models[models.indexOf(model) + 1];
    if (!next) return false;
    log(`judge: ${model} ${why}, switching to ${next}`);
    model = next;
    return true;
  };

  let calls = 0;
  let deadline = 0;
  let schemaMode: "json_schema" | "json_object" = "json_schema";

  async function ask(system: string, user: string, schema: object): Promise<unknown> {
    if (calls >= MAX_CALLS) throw new Error("judge: call budget exhausted");
    calls++;
    deadline ||= Date.now() + JUDGE_BUDGET_MS;
    // room to back off, drop the schema, and move through the spare models
    for (let attempt = 0, waits = 0; attempt < 30; attempt++) {
      if (Date.now() > deadline) throw new Error("time budget used up");
      const body = {
        model,
        temperature: 0.1,
        // Gemini Flash "thinks" by default, which is slow and not needed for this
        ...(/^gemini-/.test(model) ? { reasoning_effort: "low" } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: schemaMode === "json_schema" ? { type: "json_schema", json_schema: schema } : { type: "json_object" },
      };
      let res: Response;
      try {
        res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
        });
      } catch (e) {
        if (nextModel(`did not answer (${(e as Error).message})`)) continue;
        throw e;
      }
      if ([404, 429, 500, 503].includes(res.status)) {
        const why = (await res.text()).replace(/\s+/g, " ");
        const daily = /per ?day|limit: 0\b/i.test(why);
        if (res.status !== 404 && !daily && waits < (models.at(-1) === model ? 3 : 1)) {
          waits++;
          const wait = Math.min(Number(res.headers.get("retry-after")) || Number(/retry in (\d+)/i.exec(why)?.[1]) || 15 * waits, 60);
          log(`judge: ${model} HTTP ${res.status}, waiting ${wait}s`);
          await sleep(wait * 1000);
          continue;
        }
        if (nextModel(`HTTP ${res.status}${daily ? " (daily quota used up)" : ""}`)) {
          waits = 0;
          continue;
        }
        throw new Error(`judge HTTP ${res.status}: ${why.slice(0, 300)}`);
      }
      if (res.status === 400 && schemaMode === "json_schema") {
        log(`judge: json_schema refused (${(await res.text()).slice(0, 160)}), retrying with json_object`);
        schemaMode = "json_object";
        continue;
      }
      if (!res.ok) throw new Error(`judge HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const raw = await res.text();
      let data: { choices?: { message?: { content?: string } }[] };
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(`judge: non-JSON response (${raw.slice(0, 40).trim()})`);
      }
      const content = data.choices?.[0]?.message?.content ?? "";
      return JSON.parse(content.replace(/^```(json)?|```$/g, "").trim());
    }
    throw new Error("judge: retries exhausted");
  }

  return {
    get model() {
      return model;
    },
    get calls() {
      return calls;
    },
    ask,
    async judge(items) {
      const out = new Map<string, JudgeVerdict>();
      const queue: { batch: JudgeInput[]; retry: boolean }[] = [];
      for (let i = 0; i < items.length; i += BATCH_SIZE) queue.push({ batch: items.slice(i, i + BATCH_SIZE), retry: false });
      for (let job = queue.shift(); job; job = queue.shift()) {
        const { batch, retry } = job;
        if (calls >= MAX_CALLS) {
          log(`judge: budget reached, ${[job, ...queue].reduce((n, q) => n + q.batch.length, 0)} items left unjudged`);
          break;
        }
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
            if (v && batch.some((b) => b.id === v.id)) out.set(v.id, { ...v, model });
          }
        } catch (e) {
          log(`judge: batch failed: ${(e as Error).message}${retry ? "" : ", will retry once"}`);
          // a later batch may have found a model that answers
          if (!retry) queue.push({ batch, retry: true });
        }
      }
      return out;
    },
  };
}
