"use client";

import React from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ open, onClose }: Props) {
  if (!open) return null;

  const rules = [
    {
      num: "01",
      title: "PUMP.FUN NATIVE DEPLOY + 80 / 10 / 10 VAULT",
      desc: "Coins deploy directly to Pump.fun with a ...call mint. Creator fees (bonding curve SOL + PumpSwap wSOL) split 80% callers, 10% dev, 10% platform every 6h.",
    },
    {
      num: "02",
      title: "DYNAMIC 5X / 2X TIERS + WATERFALL → $CALLOUT BURN",
      desc: "Under $250K MC: 5x+ primary tier. Above $250K MC: drops to 2x+ so big PumpSwap runners stay incentivized. If a coin tops out with zero 5x calls, fees waterfall to 2x+ callers. Zero 2x calls? 80% buys & burns $CALLOUT.",
    },
    {
      num: "03",
      title: "ANTI-DUMP & ANTI-SHOTGUN GUARDS",
      desc: "Selling >50% of your bag within 15m of calling forfeits your payout. Max 5 eligible calls per wallet per 24h, >=10% 7d hit-rate floor, >=$8K entry MC, 5m TWAP, and >=25 unique post-call buyers.",
    },
    {
      num: "04",
      title: "EQUALITY WEIGHTING (ZERO FOLLOWER BIAS)",
      desc: "Payouts use √(Multiple) × EarlyBonus × HitRate—never follower count. Any single wallet is hard-capped at 25% of a round's pool (when >=4 callers qualify) so small trenchers always eat fairly.",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl border border-white/[0.18] bg-[#07080a] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.11] pb-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.12em] text-[#14f195] uppercase">
              05 / PROTOCOL SPECIFICATION
            </div>
            <h2 className="font-display mt-1 text-lg font-extrabold tracking-[0.02em] text-white">
              $CALLOUT RULES &amp; ANTI-ABUSE
            </h2>
          </div>
          <button
            onClick={onClose}
            className="border border-white/[0.14] p-1.5 text-[#8a949e] transition hover:border-white hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {rules.map((r) => (
            <div key={r.num} className="flex gap-4 py-4">
              <span className="font-mono text-xs font-bold text-[#14f195]">
                {r.num}
              </span>
              <div>
                <div className="font-mono text-xs font-bold tracking-[0.06em] text-white">
                  {r.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#8a949e]">
                  {r.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="arch-btn arch-btn-accent mt-4 w-full py-2.5"
        >
          UNDERSTOOD
        </button>
      </div>
    </div>
  );
}
