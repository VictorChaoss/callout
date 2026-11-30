"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download } from "lucide-react";

const SWATCHES = [
  { name: "VOID BLACK", hex: "#000000", role: "Primary Canvas" },
  { name: "MATTE SURFACE", hex: "#07080A", role: "Cards & Tables" },
  { name: "SOLANA MINT", hex: "#14F195", role: "Surgical Payout Accent" },
  { name: "WARM WHITE", hex: "#F5F7F6", role: "Primary Ink" },
  { name: "STEEL MUTED", hex: "#8A949E", role: "Secondary Metadata" },
];

const LAUNCH_COPY = [
  {
    id: "x-launch",
    label: "X LAUNCH ANNOUNCEMENT (PINNED TWEET)",
    text: `pump.fun pays callers next to nothing.

we fixed it.

introducing $CALLOUT — the launchpad that piggybacks off pump.fun & routes 80% of creator fees straight to verified 5x+ native callers.

• deploy on pump.fun with a ...call CA
• callers use pump.fun's native callouts (zero signup)
• hit 5x (<$250K MC) or 2x ($250K+ MC) → split 80% of dev fees
• sell >50% within 15m of calling → forfeited (no-dump guard)
• zero 2x calls on a coin? 80% buys & burns $CALLOUT

call winners. get paid. no KOL upfronts.`,
  },
  {
    id: "tg-pin",
    label: "TELEGRAM PINNED ANNOUNCEMENT",
    text: `🟢 WELCOME TO $CALLOUT

The first launchpad built on top of Pump.fun that pays native callers 80% of dev fees.

HOW IT WORKS:
01 / Devs launch on Pump.fun via $CALLOUT (...call vanity mint)
02 / Callers call it natively on Pump.fun — zero extra apps
03 / Hit 5x (<$250K MC) or 2x ($250K+ MC) → Claim 80% of creator fees every 6h
04 / Coin tops out? Fees waterfall to 2x+ callers. Zero 2x calls? 80% auto-buys & burns $CALLOUT.

ANTI-ABUSE LOCKED ON:
• 15m No-Dump Rule (dumping >50% forfeits payout)
• Max 5 eligible calls / 24h per wallet
• √Multiple + 25% max wallet cap (small trenchers eat equally)`,
  },
  {
    id: "dev-pitch",
    label: "DEV PITCH (REPLY / DM COPY)",
    text: `stop paying KOLs 5 SOL upfront just to dump on your chart.

launch your coin on Pump.fun through $CALLOUT — full Pump.fun curve + PumpSwap graduation, you keep 10% of dev fees, and 80% goes ONLY to native Pump.fun callers who actually send your chart 5x+ without dumping within 15m.`,
  },
];

export default function BrandPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-12">
      <div className="border-b border-white/[0.11] pb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[#8a949e] uppercase hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" /> BACK TO BOUNTY INDEX
        </Link>
        <div className="mt-3 font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
          05 / BRAND &amp; LAUNCH MEDIA KIT
        </div>
        <h1 className="font-display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
          $CALLOUT ASSETS &amp; COPY
        </h1>
        <p className="mt-2 max-w-xl text-sm text-[#8a949e]">
          Official logo mark, X/DexScreener banner, launch promo graphics, color tokens,
          and ready-to-post CT launch copy.
        </p>
      </div>

      {/* Row 1: Logo + 3:1 Header Banner */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
              <span>OFFICIAL LOGO MARK</span>
              <span>512×512 · PFP</span>
            </div>
            <div className="mt-4 flex aspect-square items-center justify-center border border-white/[0.08] bg-black p-6">
              <img
                src="/logo.png"
                alt="$CALLOUT Logo"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          <a
            href="/logo.png"
            download="callout-logo.png"
            className="arch-btn arch-btn-accent mt-5 w-full py-2.5"
          >
            <Download className="h-3.5 w-3.5" /> DOWNLOAD LOGO.PNG
          </a>
        </div>

        <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-6 lg:col-span-8">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
              <span>X / DEXSCREENER HEADER BANNER</span>
              <span>1500×500 · 3:1</span>
            </div>
            <div className="mt-4 overflow-hidden border border-white/[0.08] bg-black">
              <img
                src="/banner.png"
                alt="$CALLOUT Banner"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>

          <a
            href="/banner.png"
            download="callout-banner.png"
            className="arch-btn mt-5 w-full py-2.5"
          >
            <Download className="h-3.5 w-3.5" /> DOWNLOAD BANNER.PNG
          </a>
        </div>
      </div>

      {/* Row 2: X Launch Announcement 16:9 + Square Flywheel Visual */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-6 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
              <span>X LAUNCH ANNOUNCEMENT GRAPHIC</span>
              <span>16:9 · FEED POST</span>
            </div>
            <div className="mt-4 overflow-hidden border border-white/[0.08] bg-black">
              <img
                src="/promo-launch.png"
                alt="$CALLOUT Launch Promo"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>

          <a
            href="/promo-launch.png"
            download="callout-launch-promo.png"
            className="arch-btn mt-5 w-full py-2.5"
          >
            <Download className="h-3.5 w-3.5" /> DOWNLOAD PROMO-LAUNCH.PNG
          </a>
        </div>

        <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
              <span>FLYWHEEL EXPLAINER VISUAL</span>
              <span>1:1 · X / TG PIN</span>
            </div>
            <div className="mt-4 overflow-hidden border border-white/[0.08] bg-black">
              <img
                src="/promo-flywheel.png"
                alt="$CALLOUT Flywheel"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>

          <a
            href="/promo-flywheel.png"
            download="callout-flywheel.png"
            className="arch-btn mt-5 w-full py-2.5"
          >
            <Download className="h-3.5 w-3.5" /> DOWNLOAD PROMO-FLYWHEEL.PNG
          </a>
        </div>
      </div>

      {/* Viral Launch Copy Kit */}
      <section className="space-y-4">
        <div className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#14f195] uppercase">
          READY-TO-POST LAUNCH COPY
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {LAUNCH_COPY.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-5"
            >
              <div>
                <div className="border-b border-white/[0.08] pb-2.5 font-mono text-[10px] font-bold tracking-[0.1em] text-white uppercase">
                  {item.label}
                </div>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#8a949e]">
                  {item.text}
                </pre>
              </div>
              <button
                onClick={() => copyText(item.id, item.text)}
                className="arch-btn mt-5 w-full py-2"
              >
                {copiedId === item.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#14f195]" /> COPIED
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> COPY TEXT
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Color Tokens */}
      <section className="space-y-3">
        <div className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#8a949e] uppercase">
          COLOR ARCHITECTURE
        </div>
        <div className="grid grid-cols-2 border border-white/[0.11] bg-[#07080a] sm:grid-cols-5">
          {SWATCHES.map((s) => (
            <button
              key={s.hex}
              onClick={() => copyText(s.hex, s.hex)}
              className="group border-b border-r border-white/[0.11] p-4 text-left transition hover:bg-[#0d1014] sm:border-b-0"
            >
              <div
                className="h-12 w-full border border-white/15"
                style={{ backgroundColor: s.hex }}
              />
              <div className="mt-3 flex items-center justify-between font-mono text-[11px] font-bold text-white">
                <span>{s.hex}</span>
                {copiedId === s.hex ? (
                  <Check className="h-3 w-3 text-[#14f195]" />
                ) : (
                  <Copy className="h-3 w-3 text-[#525b66] group-hover:text-white" />
                )}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#8a949e]">{s.name}</div>
              <div className="text-[11px] text-[#525b66]">{s.role}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
