"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

// wallet code (wagmi/viem) only loads when someone actually opens the modal
const PassItOnModal = dynamic(() => import("./PassItOnModal"), { ssr: false });

export function PassItOnButton(props: { title: string; description: string; storyUrl: string; variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          props.variant === "primary"
            ? "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 font-semibold text-accent-ink hover:opacity-90"
            : "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-ink px-6 font-semibold hover:bg-ink hover:text-paper"
        }
      >
        <span aria-hidden="true">🤝</span> Pass it on
      </button>
      {open && <PassItOnModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
