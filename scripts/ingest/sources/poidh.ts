import { createPublicClient, formatEther, http, zeroAddress, type Address } from "viem";
import { base } from "viem/chains";
import { poidhAbi, poidhNftAbi } from "../../../lib/poidh-abi";
import { DEFAULT_BASE_RPC, POIDH_ADDRESS, poidhBountyUrl } from "../../../lib/poidh";
import type { PoidhClaim, PoidhData, PoidhOpenBounty, State } from "../../../lib/types";
import type { Judge } from "../gate/judge";
import { USER_AGENT } from "../http";
import { log } from "../log";

const KIND =
  /\b(donat\w*|clean(ing)? ?up|clean (a|the|your|our)|pick(ing)? up (litter|trash)|litter|plant(ing|ed)? (a |some )?(tree|trees|flowers|garden)|tree planting|volunteer\w*|feed(ing)? (the |a )?(homeless|hungry|unhoused|stray|birds|animals|neighbou?r)|food (bank|drive|pantry)|free meals?|hot meals?|soup kitchen|homeless|unhoused|shelter|random acts? of kindness|act of kindness|kindness|good deed|pay it forward|charity|elderly|nursing home|senior (center|home|citizen)|blood (drive|donation)|donate blood|recycl\w+|rescue\w*|adopt(ed|ing)? (a |an )?(pet|dog|cat|animal)|foster\w*|care packages?|(help|helping|helped) (a |an |your |the |local |someone|people|neighbou?r|stranger|elderly|homeless|community)|neighbou?rs?|thank(ing)? (a |your )?(nurse|teacher|doctor|firefighter|worker|veteran|volunteer)|community (garden|service|cleanup|fridge)|coat drive|clothing drive|warm clothes|gift(s|ing)? (to|for) (a |an )?(stranger|neighbou?r|homeless|child(ren)? in need|kids in need|family in need))\b/i;
const NOT_KIND = /\b(prank|dare|drunk|drink|shots?|beer|nsfw|onlyfans|gamble|casino|bet|degen|meme ?coin|token launch|airdrop|shill|fight|tattoo|nude|naked|memes?|mint\w*|crypto|nft|midterms?|workflow|build (a|an|the)|key purchase|preach)\b/i;

const CLASSIFY_SYSTEM = `You classify poidh bounties (people pay strangers to do something and post photo proof).
Answer true only if completing the bounty does real-world good for others or the planet: kindness, donating, cleaning up, planting, volunteering, feeding people, gifts, helping neighbors, animal care, community service.
Answer false for jokes, stunts, dares, art/content requests, self-improvement only, crypto promotion, or anything unsafe.
Return JSON {"items":[{"id":"<id>","kind":true|false}]}.`;

const CLASSIFY_SCHEMA = {
  name: "kindness",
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
          required: ["id", "kind"],
          properties: { id: { type: "string" }, kind: { type: "boolean" } },
        },
      },
    },
  },
};

export function keywordKind(name: string, description: string): boolean {
  if (NOT_KIND.test(`${name} ${description}`)) return false;
  if (KIND.test(name)) return true;
  // a passing mention isn't enough: the description has to be about it
  const hits = new Set((description.match(new RegExp(KIND.source, "gi")) ?? []).map((h) => h.toLowerCase()));
  return hits.size >= 2;
}

type BountyTuple = readonly [bigint, Address, string, string, bigint, Address, bigint, bigint];

export function resolveUri(uri: string): string {
  const u = uri.trim();
  if (u.startsWith("ipfs://")) return `https://ipfs.io/ipfs/${u.slice(7).replace(/^ipfs\//, "")}`;
  if (u.startsWith("ar://")) return `https://arweave.net/${u.slice(5)}`;
  return u;
}

async function resolveMedia(tokenUri: string): Promise<{ image: string | null; mediaType: "image" | "video" | null }> {
  if (!tokenUri) return { image: null, mediaType: null };
  if (tokenUri.startsWith("data:application/json")) {
    try {
      const json = JSON.parse(
        tokenUri.includes(";base64,") ? Buffer.from(tokenUri.split(",")[1], "base64").toString() : decodeURIComponent(tokenUri.split(",")[1]),
      );
      const img = json.image || json.animation_url;
      return img ? { image: resolveUri(img), mediaType: json.image ? "image" : "video" } : { image: null, mediaType: null };
    } catch {
      return { image: null, mediaType: null };
    }
  }
  const url = resolveUri(tokenUri);
  if (!/^https:\/\//.test(url)) return { image: null, mediaType: null };
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(12_000) });
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) {
      await res.body?.cancel();
      return { image: url, mediaType: "image" };
    }
    if (type.startsWith("video/")) {
      await res.body?.cancel();
      return { image: url, mediaType: "video" };
    }
    const json = JSON.parse(await res.text());
    if (json.image) return { image: resolveUri(String(json.image)), mediaType: "image" };
    if (json.animation_url) return { image: resolveUri(String(json.animation_url)), mediaType: "video" };
  } catch (e) {
    log(`poidh: could not resolve ${url}: ${(e as Error).message}`);
  }
  return { image: null, mediaType: null };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const iso = (sec: bigint) => new Date(Number(sec) * 1000).toISOString();

export async function syncPoidh(state: State, prev: PoidhData | null, judge: Judge | null): Promise<{ data: PoidhData; status: string }> {
  const client = createPublicClient({
    chain: base,
    transport: http(process.env.BASE_RPC_URL || DEFAULT_BASE_RPC, { timeout: 20_000, retryCount: 2 }),
    batch: { multicall: { batchSize: 1024 * 64 } },
  });
  const classifier = judge ? "llm" : "rules-2";
  if (state.poidhJudge !== classifier && state.poidhJudge !== "llm") {
    Object.assign(state, { poidhNextBountyId: 0, poidhKnownKindness: [], poidhNotKindness: [], poidhJudge: classifier });
  }
  const contract = { address: POIDH_ADDRESS, abi: poidhAbi } as const;

  const [counter, minAmount, nftAddress] = await Promise.all([
    client.readContract({ ...contract, functionName: "bountyCounter" }),
    client.readContract({ ...contract, functionName: "MIN_BOUNTY_AMOUNT" }),
    client.readContract({ ...contract, functionName: "poidhNft" }),
  ]);
  const total = Number(counter);
  log(`poidh: bountyCounter=${total}, next to scan=${state.poidhNextBountyId}`);

  // ids to read: everything new since last run, the last 50, and every known kindness bounty (to catch acceptances)
  const ids = new Set<number>();
  for (let i = state.poidhNextBountyId; i < total; i++) ids.add(i);
  for (let i = Math.max(0, total - 50); i < total; i++) ids.add(i);
  for (const k of state.poidhKnownKindness) if (k < total) ids.add(k);
  const idList = [...ids].sort((a, b) => a - b);

  const bounties = new Map<number, BountyTuple>();
  for (let i = 0; i < idList.length; i += 150) {
    const chunk = idList.slice(i, i + 150);
    const res = await client.multicall({
      contracts: chunk.map((id) => ({ ...contract, functionName: "bounties" as const, args: [BigInt(id)] as const })),
      allowFailure: true,
    });
    res.forEach((r, j) => {
      if (r.status === "success") bounties.set(chunk[j], r.result as unknown as BountyTuple);
    });
  }

  // classify bounties we have never seen
  const known = new Set(state.poidhKnownKindness);
  const notKind = new Set(state.poidhNotKindness);
  const fresh = [...bounties.entries()].filter(([id]) => !known.has(id) && !notKind.has(id));
  const keywordHits = fresh.filter(([, b]) => keywordKind(b[2], b[3]));
  for (const [id, b] of fresh) if (!keywordKind(b[2], b[3])) notKind.add(id);

  let llmChecked = 0;
  if (judge && keywordHits.length) {
    for (let i = 0; i < keywordHits.length && i < 60; i += 30) {
      const batch = keywordHits.slice(i, i + 30);
      try {
        const out = (await judge.ask(
          CLASSIFY_SYSTEM,
          JSON.stringify(batch.map(([id, b]) => ({ id: String(id), title: b[2], description: clip(b[3], 300) }))),
          CLASSIFY_SCHEMA,
        )) as { items?: { id: string; kind: boolean }[] };
        for (const r of out.items ?? []) {
          const id = Number(r.id);
          if (!batch.some(([bid]) => bid === id)) continue;
          (r.kind ? known : notKind).add(id);
          llmChecked++;
        }
      } catch (e) {
        log(`poidh: llm classify failed: ${(e as Error).message}`);
        break;
      }
    }
    // anything the LLM didn't get to stays unclassified and is retried next run
  } else {
    for (const [id] of keywordHits) known.add(id);
  }

  const prevClaims = new Map((prev?.claims ?? []).map((c) => [c.claimId, c]));
  const claims: PoidhClaim[] = [];
  const open: PoidhOpenBounty[] = [];

  const kindIds = [...known].filter((id) => bounties.has(id));
  const accepted = kindIds.filter((id) => {
    const b = bounties.get(id)!;
    return b[5] !== zeroAddress && b[5].toLowerCase() !== b[1].toLowerCase();
  });

  // claim details for accepted kindness bounties
  const claimIds = accepted.map((id) => bounties.get(id)![7]);
  const claimRes = claimIds.length
    ? await client.multicall({
        contracts: claimIds.map((cid) => ({ ...contract, functionName: "claims" as const, args: [cid] as const })),
        allowFailure: true,
      })
    : [];
  const uriRes = claimIds.length
    ? await client.multicall({
        contracts: claimIds.map((cid) => ({ address: nftAddress, abi: poidhNftAbi, functionName: "tokenURI" as const, args: [cid] as const })),
        allowFailure: true,
      })
    : [];

  for (let i = 0; i < accepted.length; i++) {
    const id = accepted[i];
    const b = bounties.get(id)!;
    const cid = Number(claimIds[i]);
    const c = claimRes[i]?.status === "success" ? (claimRes[i].result as unknown as readonly [bigint, Address, bigint, Address, string, string, bigint, boolean]) : null;
    const cached = prevClaims.get(cid);
    let amount = b[4];
    if (amount === 0n) {
      // the bounty's amount is zeroed on payout; contributions are still recorded per participant
      try {
        const [, amts] = await client.readContract({ ...contract, functionName: "getParticipants", args: [BigInt(id)] });
        amount = amts.reduce((a, x) => a + x, 0n);
      } catch {
        /* keep 0 */
      }
    }
    const media =
      cached?.image != null
        ? { image: cached.image, mediaType: cached.mediaType }
        : await resolveMedia(uriRes[i]?.status === "success" ? String(uriRes[i].result) : "");
    claims.push({
      bountyId: id,
      webId: id + 986,
      bountyTitle: clip(b[2], 140),
      bountyDescription: clip(b[3], 280),
      amountEth: formatEther(amount),
      claimId: cid,
      claimTitle: clip(c?.[4] ?? "", 140),
      claimDescription: clip(c?.[5] ?? "", 280),
      image: media.image,
      mediaType: media.mediaType,
      createdAt: iso(c?.[6] ?? b[6]),
      url: poidhBountyUrl(id),
    });
  }

  for (const id of kindIds) {
    const b = bounties.get(id)!;
    if (b[5] === zeroAddress && b[4] > 0n) {
      open.push({
        bountyId: id,
        webId: id + 986,
        title: clip(b[2], 140),
        description: clip(b[3], 280),
        amountEth: formatEther(b[4]),
        createdAt: iso(b[6]),
        url: poidhBountyUrl(id),
      });
    }
  }

  // keep claims from earlier runs that we didn't re-read this time
  for (const c of prev?.claims ?? []) if (known.has(c.bountyId) && !claims.some((x) => x.claimId === c.claimId)) claims.push(c);
  claims.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  open.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // unclassified keyword hits (LLM budget ran out) are re-read next time by not advancing past them
  const unclassified = keywordHits.map(([id]) => id).filter((id) => !known.has(id) && !notKind.has(id));
  state.poidhNextBountyId = unclassified.length ? Math.min(...unclassified) : total;
  state.poidhKnownKindness = [...known].sort((a, b) => a - b);
  state.poidhNotKindness = [...notKind].filter((id) => id >= state.poidhNextBountyId - 1000).sort((a, b) => a - b);

  return {
    data: { updatedAt: new Date().toISOString(), minBountyAmountWei: minAmount.toString(), claims: claims.slice(0, 120), open: open.slice(0, 60) },
    status: `ok: ${total} bounties, ${known.size} kindness (${llmChecked} llm-checked), ${claims.length} proven, ${open.length} open`,
  };
}
