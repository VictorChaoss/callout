"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { Check, Copy } from "lucide-react";
import { useActiveWallet } from "./WalletContextProvider";
import { HowItWorksModal } from "./HowItWorksModal";
import { PLATFORM_TOKEN } from "@/lib/pump/constants";
import { shortAddr } from "@/lib/format";

const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

export function Navbar() {
  const pathname = usePathname();
  const { demoMode, setDemoMode, activeHandle } = useActiveWallet();
  const [howOpen, setHowOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const navLinks = [
    { href: "/", index: "01", label: "BOUNTIES" },
    { href: "/launch", index: "02", label: "LAUNCH" },
    { href: "/claim", index: "03", label: "CLAIM" },
    { href: "/flywheel", index: "04", label: "FLYWHEEL" },
    { href: "/brand", index: "05", label: "BRAND" },
  ];

  const copyPlatformCa = () => {
    navigator.clipboard.writeText(PLATFORM_TOKEN.MINT);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <header className="sticky top-0 z-50 h-[54px] w-full border-b border-white/[0.11] bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-5 sm:px-7">
          {/* Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <img
              src="/logo.png"
              alt="$CALLOUT"
              className="h-7 w-7 border border-white/15 object-contain"
            />
            <span className="font-display text-[15px] font-extrabold tracking-[0.06em] text-white">
              CALLOUT
            </span>
            <span className="border-l border-white/20 pl-2.5 font-mono text-[11px] font-semibold tracking-[0.08em] text-[#14f195]">
              $CALLOUT
            </span>
          </Link>

          {/* Numbered Architectural Nav Links */}
          <nav className="hidden items-center gap-5 lg:flex">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`font-mono text-[11px] font-medium tracking-[0.09em] transition ${
                    active ? "text-[#14f195]" : "text-[#8a949e] hover:text-white"
                  }`}
                >
                  {link.index} / {link.label}
                </Link>
              );
            })}
            <button
              onClick={() => setHowOpen(true)}
              className="font-mono text-[11px] font-medium tracking-[0.09em] text-[#8a949e] transition hover:text-white"
            >
              06 / RULES
            </button>
          </nav>

          {/* Right HUD Actions (Maxi-style CA copy + Demo + Wallet) */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={copyPlatformCa}
              title="Copy $CALLOUT Contract Address"
              className="hidden h-8 items-center gap-2 rounded-[2px] border border-white/[0.14] bg-[#07080a] px-2.5 font-mono text-[10px] tracking-[0.06em] transition hover:border-white/40 xl:inline-flex"
            >
              <span className="text-[#8a949e]">CA</span>
              <span className="text-white">{shortAddr(PLATFORM_TOKEN.MINT, 4)}</span>
              <span className="text-[#14f195]">
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </span>
            </button>

            <button
              onClick={() => setDemoMode(!demoMode)}
              title="Toggle demo caller wallet (@trench_god)"
              className={`hidden h-8 items-center gap-1.5 rounded-[2px] border px-2.5 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase transition sm:inline-flex ${
                demoMode
                  ? "border-[#14f195]/40 bg-[#14f195]/10 text-[#14f195]"
                  : "border-white/[0.14] text-[#8a949e] hover:text-white"
              }`}
            >
              {demoMode ? activeHandle : "DEMO"}
            </button>

            <WalletMultiButton />
          </div>
        </div>
      </header>

      {/* Mobile crisp sub-nav */}
      <div className="flex items-center justify-around border-b border-white/[0.08] bg-black px-2 py-2 lg:hidden">
        {navLinks.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`font-mono text-[10px] font-semibold tracking-[0.06em] ${
                active ? "text-[#14f195]" : "text-[#8a949e]"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
        <button
          onClick={() => setHowOpen(true)}
          className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#8a949e] hover:text-white"
        >
          RULES
        </button>
      </div>

      <HowItWorksModal open={howOpen} onClose={() => setHowOpen(false)} />
    </>
  );
}
