"use client";

type Sdk = typeof import("@farcaster/miniapp-sdk").sdk;
let sdkPromise: Promise<Sdk | null> | null = null;

/** Loads the Farcaster SDK only when we're actually inside a Farcaster client. Never blocks outside. */
export function getMiniApp(): Promise<Sdk | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  // mini apps run in an iframe (web) or a React Native WebView (mobile)
  const embedded = window.parent !== window || !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;
  if (!embedded) return Promise.resolve(null);
  sdkPromise ??= import("@farcaster/miniapp-sdk")
    .then(async ({ sdk }) => ((await sdk.isInMiniApp()) ? sdk : null))
    .catch(() => null);
  return sdkPromise;
}
