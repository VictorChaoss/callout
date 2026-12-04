"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { PLATFORM_TOKEN } from "@/lib/pump/constants";
import { shortAddr } from "@/lib/format";

export function Footer() {
  const [copied, setCopied] = useState(false);

  const copyCa = () => {
    navigator.clipboard.writeText(PLATFORM_TOKEN.MINT);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <footer className="border-t border-white/[0.11] bg-black">
      <div className="mx-auto flex max-w-[1380px] flex-col justify-between gap-6 px-5 py-8 sm:flex-row sm:items-center sm:px-7">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="$CALLOUT"
              className="h-5 w-5 border border-white/15 object-contain"
            />
            <span className="font-display text-xs font-extrabold tracking-[0.08em] text-white">
              CALLOUT PROTOCOL
            </span>
            <span className="inline-flex items-center gap-1.5 border-l border-white/15 pl-2.5 font-mono text-[10px] tracking-[0.08em] text-[#14f195]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#14f195]" />
              PUMP.FUN V2 LIVE
            </span>
          </div>
          <p className="font-mono text-[10px] tracking-[0.06em] text-[#525b66]">
            SHARED CALLER FEE POOL · 5M TWAP · 15M NO-DUMP GUARD · $CALLOUT BURN
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] tracking-[0.09em] text-[#8a949e]">
          <Link href="/" className="transition hover:text-white">
            BOUNTIES
          </Link>
          <Link href="/launch" className="transition hover:text-white">
            LAUNCH
          </Link>
          <Link href="/claim" className="transition hover:text-white">
            CLAIM
          </Link>
          <Link href="/flywheel" className="transition hover:text-white">
            FLYWHEEL
          </Link>
          <Link href="/brand" className="transition hover:text-white">
            BRAND KIT
          </Link>
          <Link href="/protocol" className="transition hover:text-white">
            HOW IT WORKS
          </Link>

          <button
            onClick={copyCa}
            className="inline-flex items-center gap-1.5 border border-white/[0.14] bg-[#07080a] px-2.5 py-1 text-white transition hover:border-[#14f195]"
          >
            <span className="text-[#8a949e]">$CALLOUT</span>
            <span>{shortAddr(PLATFORM_TOKEN.MINT, 4)}</span>
            {copied ? (
              <Check className="h-3 w-3 text-[#14f195]" />
            ) : (
              <Copy className="h-3 w-3 text-[#8a949e]" />
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
