"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import { PUMP_PROGRAM_ID, PUMPSWAP_AMM_PROGRAM_ID } from "@/lib/pump/constants";

const STEPS = [
  {
    num: "01",
    title: "LAUNCH NATIVELY ON PUMP.FUN",
    desc: "Devs deploy through $CALLOUT using Pump.fun’s native program (SOL, USDC, or Custom quote pairs). Your coin appears instantly on Pump.fun, Axiom, Photon, BullX, and DexScreener with full bonding curve liquidity and automatic PumpSwap graduation.",
  },
  {
    num: "02",
    title: "CALL IT NATIVELY ON PUMP.FUN",
    desc: "Zero signup, zero extra apps. Callers simply use Pump.fun’s built-in Callouts feature. Our 24/7 indexer captures the caller’s Solana wallet, entry Market Cap, and timestamp automatically.",
  },
  {
    num: "03",
    title: "VERIFIED 5M TWAP + ANTI-DUMP CHECK",
    desc: "Live trade streams compute a real 5-minute Time-Weighted Average Price (TWAP) so 1-block candle wicks cannot fake a multiple, while monitoring caller wallets for 15 minutes to disqualify anyone who dumps on their own call.",
  },
  {
    num: "04",
    title: "SPLIT CREATOR FEES EVERY 6H ROUND",
    desc: "At round settlement, accrued bonding curve (SOL) and PumpSwap creator fees are swept and split fairly across every verified caller who hit the target multiple—with zero follower-count bias.",
  },
];

const TIERS = [
  {
    tier: "BASE PAYOUT",
    condition: "2.0X – 4.99X (5M TWAP)",
    requirement: "1.0× WEIGHT",
    outcome:
      "Unlocks the shared creator fee pool—so callers who help graduate a coin eat immediately.",
  },
  {
    tier: "CONVICTION BOOST",
    condition: "5.0X – 9.99X (5M TWAP)",
    requirement: "2.5× WEIGHT",
    outcome:
      "2.5× larger share of the round’s creator fee pool for catching real runners early.",
  },
  {
    tier: "SNIPER TIER",
    condition: "10.0X+ (5M TWAP)",
    requirement: "4.0× WEIGHT",
    outcome:
      "Maximum 4× share multiplier (subject to the 25% max per-wallet equality cap).",
  },
  {
    tier: "BELOW 2X",
    condition: "0 VERIFIED 2X+ CALLS",
    requirement: "REWARD ROLLOVER",
    outcome:
      "Fees from underperforming coins roll back into supercharging active winning coin reward pools & $CALLOUT buybacks.",
  },
];

const ANTI_ABUSE = [
  {
    rule: "15-MINUTE NO-DUMP GUARD",
    detail:
      "Selling >50% of your bag within 15 minutes of posting a Pump.fun callout automatically forfeits your fee share for that round.",
  },
  {
    rule: "5 CALLS / 24H CONVICTION CAP",
    detail:
      "Only a wallet’s first 5 callouts per 24 hours are payout-eligible—preventing shotgun bots from spamming every new launch.",
  },
  {
    rule: "10% ROLLING HIT-RATE FLOOR",
    detail:
      "Wallets with a 7-day accuracy below 10% are flagged as spam and excluded; high-accuracy callers earn up to a 1.5x weight boost.",
  },
  {
    rule: "BLOCK-0 & WASH-PUMP FILTERS",
    detail:
      "Callouts under $8K entry MC are ignored (blocks sniper bots), and coins require >= 25 unique post-call buyers to unlock payouts.",
  },
  {
    rule: "ZERO FOLLOWER-COUNT BIAS",
    detail:
      "A 50-follower trencher who calls a winner early earns the exact same rate as a 100K-follower KOL. Payouts only measure call quality.",
  },
  {
    rule: "√MULTIPLE + 25% WALLET CAP",
    detail:
      "Square-root multiple weighting plus a 25% hard cap per wallet (when >= 4 callers qualify) ensures every legit caller gets a real cut.",
  },
];

const FAQS = [
  {
    q: "Do callers need to sign up on calloutpad.xyz before calling a coin?",
    a: "No. Just post a normal native Pump.fun callout on any coin launched through $CALLOUT. When your call qualifies, connect that same Solana wallet on /claim, sign a free verification message, and claim your SOL.",
  },
  {
    q: "How do I know someone can’t claim my SOL?",
    a: "Every claim requires a cryptographic Ed25519 signature from your Phantom or Solflare wallet, verified server-side before the Escrow Vault releases SOL on-chain.",
  },
  {
    q: "Why would a dev launch here instead of raw Pump.fun?",
    a: "Instead of paying KOLs upfront in SOL just to get dumped on, devs get performance-only marketing: native Pump.fun callers only earn fees after sending the chart 5x+ (or 2x+ above $250K MC) without dumping within 15 minutes.",
  },
  {
    q: "Which liquidity pairs are supported?",
    a: "Pump.fun native SOL, USDC, and Custom pairs (including pairing directly with $CALLOUT).",
  },
];

export default function ProtocolPage() {
  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="border-b border-white/[0.11] pb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[#8a949e] uppercase hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" /> BACK TO BOUNTY INDEX
        </Link>
        <div className="mt-3 font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
          05 / TECHNICAL ARCHITECTURE &amp; PROTOCOL RULES
        </div>
        <h1 className="font-display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-5xl">
          HOW $CALLOUT WORKS
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#8a949e]">
          A transparent breakdown of how <span className="text-white">$CALLOUT</span>{" "}
          piggybacks off Pump.fun &amp; PumpSwap, verifies native callouts on-chain,
          blocks dumpers and shotgun bots, and splits creator fees across everyone who
          calls winners.
        </p>
      </div>

      {/* 01 / 4-Step Flow */}
      <section className="space-y-4">
        <div className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#8a949e] uppercase">
          01 / END-TO-END FLOW
        </div>
        <div className="grid grid-cols-1 border border-white/[0.11] bg-[#07080a] md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, idx) => (
            <div
              key={s.num}
              className={`p-6 ${
                idx < 3 ? "border-b border-white/[0.11] lg:border-b-0 lg:border-r" : ""
              }`}
            >
              <div className="font-mono text-xs font-bold text-[#14f195]">{s.num}</div>
              <h2 className="mt-2 font-mono text-xs font-bold tracking-[0.06em] text-white">
                {s.title}
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-[#8a949e]">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 02 / Dynamic 5x / 2x Payout Tiers */}
      <section className="space-y-4">
        <div className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#8a949e] uppercase">
          02 / DYNAMIC 5X &amp; 2X PAYOUT TIERS
        </div>
        <div className="overflow-x-auto border border-white/[0.11] bg-[#07080a]">
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/[0.11] text-[10px] tracking-[0.1em] text-[#8a949e] uppercase">
                <th className="px-5 py-3 font-medium">TIER</th>
                <th className="px-4 py-3 font-medium">CONDITION</th>
                <th className="px-4 py-3 font-medium">REQUIREMENT</th>
                <th className="px-5 py-3 font-medium">PAYOUT BEHAVIOR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {TIERS.map((t) => (
                <tr key={t.tier} className="hover:bg-[#0d1014]">
                  <td className="px-5 py-4 font-bold text-white">{t.tier}</td>
                  <td className="px-4 py-4 text-[#8a949e]">{t.condition}</td>
                  <td className="px-4 py-4 font-bold text-[#14f195]">
                    {t.requirement}
                  </td>
                  <td className="px-5 py-4 font-sans text-xs text-[#8a949e]">
                    {t.outcome}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03 / Anti-Abuse, Anti-Dump & Equality */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#14f195] uppercase">
          <ShieldCheck className="h-4 w-4" />
          03 / ANTI-DUMP, ANTI-BOT &amp; EQUALITY ENGINE
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ANTI_ABUSE.map((item) => (
            <div
              key={item.rule}
              className="border border-white/[0.11] bg-[#07080a] p-5"
            >
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-white">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#14f195]" />
                {item.rule}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#8a949e]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 04 / On-Chain Programs & Transparency */}
      <section className="border border-white/[0.11] bg-[#07080a] p-6">
        <div className="border-b border-white/[0.11] pb-3 font-mono text-[11px] font-semibold tracking-[0.12em] text-white uppercase">
          04 / ON-CHAIN INFRASTRUCTURE &amp; VERIFICATION
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 font-mono text-xs md:grid-cols-3">
          <div className="border border-white/[0.08] bg-black p-4">
            <div className="text-[10px] text-[#8a949e]">PUMP.FUN PROGRAM</div>
            <div className="mt-1 break-all text-[11px] text-white">
              {PUMP_PROGRAM_ID}
            </div>
          </div>
          <div className="border border-white/[0.08] bg-black p-4">
            <div className="text-[10px] text-[#8a949e]">PUMPSWAP AMM PROGRAM</div>
            <div className="mt-1 break-all text-[11px] text-white">
              {PUMPSWAP_AMM_PROGRAM_ID}
            </div>
          </div>
          <div className="border border-white/[0.08] bg-black p-4">
            <div className="text-[10px] text-[#8a949e]">PROTOCOL ESCROW VAULT</div>
            <a
              href="https://solscan.io/account/391984zHozWvFkTvjZjy5qUYX6iRYqGARV6hQyRmhHU7"
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 break-all text-[11px] text-[#14f195] hover:underline"
            >
              391984zHozWvFkTvjZjy5qUYX6iRYqGARV6hQyRmhHU7
              <ArrowUpRight className="h-3 w-3 shrink-0" />
            </a>
          </div>
        </div>
      </section>

      {/* 05 / FAQ */}
      <section className="space-y-4">
        <div className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#8a949e] uppercase">
          05 / FREQUENTLY ASKED QUESTIONS
        </div>
        <div className="divide-y divide-white/[0.08] border border-white/[0.11] bg-[#07080a]">
          {FAQS.map((f) => (
            <div key={f.q} className="p-5">
              <h3 className="text-sm font-bold text-white">{f.q}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8a949e]">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTAs */}
      <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.11] pt-6">
        <Link href="/launch" className="arch-btn arch-btn-accent">
          LAUNCH ON PUMP.FUN <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <Link href="/claim" className="arch-btn">
          CHECK CLAIMABLE SOL
        </Link>
      </div>
    </div>
  );
}
