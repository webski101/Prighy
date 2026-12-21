"use client";

import { useEffect } from "react";
import { getMiniApp } from "./miniapp";

/** Inside Farcaster: tell the host we've rendered, which hides the splash screen. */
export function MiniAppReady() {
  useEffect(() => {
    getMiniApp().then((sdk) => sdk?.actions.ready().catch(() => undefined));
  }, []);
  return null;
}
