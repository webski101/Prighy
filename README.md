# Prighy

**Only good things happening in the world, with receipts.** Live at **https://prighy.vercel.app**

Prighy is a morning paper that prints only good news and shows its work. Every story is a real, recent event, links to the outlet that reported it, and carries receipts: how many outlets covered it, which primary sources it cites, who judged it and which checks it passed. Everything it rejects is public too, at [/filtered](https://prighy.vercel.app/filtered).

Built for [poidh bounty #1627](https://poidh.xyz/base/bounty/1627). MIT licensed.

## Architecture

```
GitHub Action (hourly, :17)          this repo                Vercel
┌──────────────────────────┐   ┌────────────────────┐   ┌──────────────────┐
│ scripts/ingest.ts        │   │ data/*.json        │   │ Next.js, static  │
│ RSS + GDELT + poidh      │──▶│ (the only database)│──▶│ redeploys on     │
│ + visitor submissions    │   │                    │   │ every commit     │
│ → the gate               │   └────────────────────┘   └──────────────────┘
└──────────────────────────┘
```

There is no database and no server to keep alive.

| Path | What it is |
| --- | --- |
| `scripts/ingest.ts` | The hourly run: collect, gate, score, write JSON |
| `scripts/ingest/gate/` | One file per check, unit tested in `tests/` |
| `scripts/ingest/sources/` | RSS, GDELT, poidh, submissions |
| `config/` | Feed list and domain blocklist |
| `data/` | Stories, daily editions, rejections, poidh claims, run state |
| `app/`, `components/`, `lib/` | The site |

## Sources

- **Curated RSS**: Good News Network, Reasons to be Cheerful, The Optimist Daily, Good Good Good, Fix the News, Mongabay (global, Latin America, Brazil, Indonesia, India), ScienceDaily, The Better India, Global Voices, Eco-Business, Dialogue Earth, How We Made It In Africa, BirdLife International, RNZ Pacific, Positive News. Feeds are re-checked every run; one that fails is skipped and logged in `data/state.json`. Positive News currently answers 403 to servers. EurekAlert was left out because no working feed URL could be verified.
- **[GDELT DOC 2.0](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/)**: about 8 countries per run, weighted toward the ones with the fewest stories. Best effort: the run succeeds without it. GDELT stories need the LLM judge.
- **poidh V3 on Base** (`0x5555Fa783936C260f77385b4E153B9725feF1719`): accepted kindness bounties with photo proof, and open ones anyone can complete. Read-only view calls. The ABI is copied from [poidh-app](https://github.com/picsoritdidnthappen/poidh-app).
- **Visitors**: [/submit](https://prighy.vercel.app/submit) opens a GitHub issue. The next run judges it with the same gate, comments the verdict and closes it.

## The gate (fail-closed)

A story is published only if every check passes. Every rejection is logged with its reason.

1. **Dedupe.** Canonical URL and normalized headline; near-duplicates (title-word Jaccard ≥ 0.6) are clustered and count as corroboration.
2. **Blocklist.** PR wires and content farms (`config/blocklist.json`).
3. **Bait.** Clickbait phrases, listicles, two or more `!`, shouting.
4. **Freshness.** Published within 7 days.
5. **Judge.** A small LLM must find it real, positive, not manufactured (PR, product launch, celebrity, sponsored, astroturf, unverifiable viral), with confidence ≥ 0.7. It also writes the summary and the "pass it on" action.
6. **Live link and primary sources.** The article must load. Links to doi.org, .gov, .edu, WHO, UN, journals and recognized NGOs are recorded. Article text is never stored.
7. **Rules-only fallback.** With no LLM, only curated-RSS stories with positive keywords and no negative, speculative or explainer wording are published, marked `rules`. They are re-judged as soon as an LLM is available.

Score = corroboration + primary source + source tier + recency. The **morning edition** is built on the first run after 00:00 UTC: 7 stories, at least 4 continents, at most 2 per continent, at least 3 categories.

> **About the LLM judge.** It was designed for GitHub Models, which GitHub [retired on 30 July 2026](https://github.blog/changelog/2026-07-01-github-models-is-being-fully-retired-on-july-30-2026/). It now works with any OpenAI-compatible endpoint; set `LLM_API_KEY`. Vercel AI Gateway, Google Gemini, OpenAI and OpenRouter keys are recognised automatically.

## Hourly timer

`.github/workflows/hourly.yml` starts a refresh every hour. If GitHub's scheduler doesn't fire, any outside cron service can do it: send `POST https://api.github.com/repos/webski101/Prighy/actions/workflows/refresh.yml/dispatches` with the body `{"ref":"claude/kind-clarke-yvn143"}` and an `Authorization: Bearer <token>` header, using a fine-grained token with **Actions: Read and write** on this repo only. Runs never overlap, so using both is safe.

## Copyright

Prighy stores the headline as published, outlet, link, date and its own summary. It never shows article text or publisher images: card art is generated. poidh proof photos are attributed and linked. Flags in share images are [Twemoji](https://github.com/jdecked/twemoji) (CC-BY 4.0).

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run ingest         # one refresh run, writes data/
npm test               # gate unit tests
npm run verify-feeds   # check every RSS feed
npm run check-links    # check every story link (add -- --drop to remove dead ones)
npm run check-site     # check share tags and images on the live site
```

## Environment variables

See [`.env.example`](.env.example). None are needed to browse or develop.

| Variable | Where | Purpose |
| --- | --- | --- |
| `LLM_API_KEY` | GitHub Actions secret | LLM judge. Without it the rules fallback runs |
| `LLM_BASE_URL` | GitHub Actions variable | OpenAI-compatible base URL. Only needed if the key type isn't recognised |
| `MODEL` | GitHub Actions variable | Optional. Default: a small OpenAI model, or the newest stable Gemini Flash |
| `BASE_RPC_URL` | GitHub Actions variable | Default `https://mainnet.base.org` |
| `GH_ISSUES_TOKEN` | Vercel | Fine-grained PAT, Issues: write on this repo only, for `/submit` |
| `NEXT_PUBLIC_SITE_URL` | Vercel, Actions variable | Default `https://prighy.vercel.app` |
| `FARCASTER_HEADER`, `FARCASTER_PAYLOAD`, `FARCASTER_SIGNATURE` | Vercel | Signed `accountAssociation` for the Farcaster manifest |
