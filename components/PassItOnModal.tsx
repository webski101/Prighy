"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatEther, parseEther, parseEventLogs } from "viem";
import { base } from "viem/chains";
import {
  createConfig,
  http,
  useAccount,
  useConnect,
  useDisconnect,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
  WagmiProvider,
  type CreateConnectorFn,
} from "wagmi";
import { coinbaseWallet, injected } from "wagmi/connectors";
import { farcasterMiniApp } from "@farcaster/miniapp-wagmi-connector";
import { poidhAbi } from "@/lib/poidh-abi";
import { BASE_CHAIN_ID, DEFAULT_BASE_RPC, POIDH_ADDRESS, poidhBountyUrl } from "@/lib/poidh";
import { getMiniApp } from "./miniapp";

const RPC = process.env.NEXT_PUBLIC_BASE_RPC_URL || DEFAULT_BASE_RPC;

function makeConfig(inMiniApp: boolean) {
  const connectors: CreateConnectorFn[] = [];
  if (inMiniApp) connectors.push(farcasterMiniApp() as unknown as CreateConnectorFn);
  connectors.push(injected({ shimDisconnect: true }));
  connectors.push(coinbaseWallet({ appName: "Prighy", preference: { options: "smartWalletOnly" } }));
  return createConfig({ chains: [base], transports: { [base.id]: http(RPC) }, connectors, ssr: false });
}

interface Props {
  title: string;
  description: string;
  storyUrl: string;
  onClose: () => void;
}

export default function PassItOnModal(props: Props) {
  const [inMiniApp, setInMiniApp] = useState<boolean | null>(null);
  useEffect(() => {
    getMiniApp().then((sdk) => setInMiniApp(!!sdk));
  }, []);
  const config = useMemo(() => (inMiniApp === null ? null : makeConfig(inMiniApp)), [inMiniApp]);
  const [qc] = useState(() => new QueryClient());
  return (
    <Dialog onClose={props.onClose}>
      {config ? (
        <WagmiProvider config={config}>
          <QueryClientProvider client={qc}>
            <BountyForm {...props} inMiniApp={!!inMiniApp} />
          </QueryClientProvider>
        </WagmiProvider>
      ) : (
        <p className="p-6 text-muted">Loading…</p>
      )}
    </Dialog>
  );
}

function Dialog({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="pio-title"
      className="m-auto w-[min(34rem,calc(100vw-1.5rem))] rounded-3xl border border-rule bg-card p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      <div className="max-h-[90svh] overflow-y-auto">{children}</div>
    </dialog>
  );
}

const field = "mt-1 w-full rounded-xl border border-rule bg-paper px-3 py-2.5 text-base text-ink placeholder:text-muted";
const primary = "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-5 font-semibold text-accent-ink disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-full border border-rule bg-paper px-4 text-sm font-medium hover:border-ink";

function BountyForm({ title: t0, description: d0, storyUrl, onClose, inMiniApp }: Props & { inMiniApp: boolean }) {
  const [title, setTitle] = useState(t0);
  const [description, setDescription] = useState(`${d0}\n\nInspired by: ${storyUrl}`);
  const [typed, setAmount] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect, isPending: connecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { data: minWei } = useReadContract({ address: POIDH_ADDRESS, abi: poidhAbi, functionName: "MIN_BOUNTY_AMOUNT", chainId: BASE_CHAIN_ID });
  const { writeContract, data: hash, isPending: signing, error: writeError, reset } = useWriteContract();
  const { data: receipt, isLoading: confirming } = useWaitForTransactionReceipt({ hash, chainId: BASE_CHAIN_ID });

  // defaults to the live minimum until the visitor types something
  const amount = typed ?? (minWei !== undefined ? formatEther(minWei) : "");

  // auto-connect inside Farcaster
  useEffect(() => {
    if (inMiniApp && !isConnected) {
      const fc = connectors.find((c) => c.id === "farcaster");
      if (fc) connect({ connector: fc });
    }
  }, [inMiniApp, isConnected, connectors, connect]);

  const bountyId = useMemo(() => {
    if (!receipt) return null;
    const logs = parseEventLogs({ abi: poidhAbi, eventName: "BountyCreated", logs: receipt.logs });
    return logs[0]?.args.id ?? null;
  }, [receipt]);

  let wei: bigint | null = null;
  try {
    wei = amount ? parseEther(amount as `${number}`) : null;
  } catch {
    wei = null;
  }
  const tooLow = wei !== null && minWei !== undefined && wei < minWei;
  const fullText = `${title}\n\n${description}`;
  const hasInjected = typeof window !== "undefined" && !!(window as unknown as { ethereum?: unknown }).ethereum;

  async function copyText() {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
    } catch {
      window.prompt("Copy the bounty text", fullText);
    }
  }

  if (bountyId !== null) {
    const url = poidhBountyUrl(bountyId);
    return (
      <div className="p-6 text-center">
        <p className="text-5xl" aria-hidden="true">🎉</p>
        <h2 id="pio-title" className="mt-3 font-serif text-2xl font-semibold">Your bounty is live</h2>
        <p className="mt-2 text-ink-2">Anyone who does it and posts proof can claim it. You pick the winner.</p>
        <a href={url} className={`${primary} mt-5`}>Open bounty #{Number(bountyId) + 986} on poidh ↗</a>
        <button type="button" onClick={onClose} className={`${secondary} mt-3`}>Close</button>
      </div>
    );
  }

  return (
    <form
      className="p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!wei || tooLow) return;
        writeContract({ address: POIDH_ADDRESS, abi: poidhAbi, functionName: "createOpenBounty", args: [title, description], value: wei, chainId: BASE_CHAIN_ID });
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="pio-title" className="font-serif text-2xl font-semibold">Pass it on</h2>
          <p className="mt-1 text-sm text-ink-2">Turn this story into a poidh bounty on Base. Others can add to the pot; anyone can claim it with photo proof.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-2xl hover:bg-paper">×</button>
      </div>

      <label className="mt-5 block text-sm font-medium">
        Bounty title
        <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />
      </label>
      <label className="mt-4 block text-sm font-medium">
        What to do (and what proof to post)
        <textarea className={`${field} min-h-36`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} required />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Reward (ETH on Base)
        <input className={field} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.trim())} aria-describedby="amt-help" />
        <span id="amt-help" className={`mt-1 block text-xs ${tooLow ? "font-semibold text-accent" : "text-muted"}`}>
          {minWei !== undefined ? `poidh minimum right now: ${formatEther(minWei)} ETH (read live from the contract)` : "Reading poidh's minimum from Base…"}
        </span>
      </label>

      <div className="mt-6 space-y-3">
        {!isConnected ? (
          <>
            <p className="text-sm font-medium">Connect a wallet</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {connectors
                .filter((c) => c.id !== "injected" || hasInjected)
                .map((c) => (
                  <button key={c.uid} type="button" disabled={connecting} onClick={() => connect({ connector: c, chainId: BASE_CHAIN_ID })} className={secondary}>
                    {c.id === "injected" ? "Browser wallet" : c.id === "farcaster" ? "Farcaster wallet" : c.name.includes("Coinbase") ? "Coinbase Smart Wallet" : c.name}
                  </button>
                ))}
            </div>
            {connectError && <p className="text-sm text-accent">{connectError.message.split("\n")[0]}</p>}
          </>
        ) : chainId !== BASE_CHAIN_ID ? (
          <button type="button" className={primary} disabled={switching} onClick={() => switchChain({ chainId: BASE_CHAIN_ID })}>
            {switching ? "Switching…" : "Switch to Base"}
          </button>
        ) : (
          <>
            <button type="submit" className={primary} disabled={!wei || tooLow || signing || confirming}>
              {signing ? "Confirm in your wallet…" : confirming ? "Creating bounty on Base…" : `Create bounty for ${amount || "…"} ETH`}
            </button>
            <p className="text-center text-xs text-muted">
              Connected {address?.slice(0, 6)}…{address?.slice(-4)} ·{" "}
              <button type="button" className="underline" onClick={() => disconnect()}>disconnect</button>
            </p>
            {writeError && (
              <p className="text-sm text-accent">
                {writeError.message.split("\n")[0]}{" "}
                <button type="button" className="underline" onClick={() => reset()}>try again</button>
              </p>
            )}
          </>
        )}
      </div>

      <div className="mt-6 border-t border-rule pt-4">
        <p className="text-sm text-ink-2">No wallet? Copy the text and post it on poidh yourself.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={copyText} className={secondary}>{copied ? "Copied ✓" : "Copy bounty text"}</button>
          <a href="https://poidh.xyz" className={secondary}>Open poidh ↗</a>
        </div>
      </div>
    </form>
  );
}
