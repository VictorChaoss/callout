"use client";

import React from "react";
import Link from "next/link";
import { Flame, Megaphone, Zap } from "lucide-react";
import { formatMc, formatSol, shortAddr, timeAgo } from "@/lib/format";
import type { Coin } from "@/lib/types";
import type { RoundPayoutMode } from "@/lib/pump/fees-engine";

export interface CoinWithStats extends Coin {
  calloutsCount: number;
  qualified5xCount: number;
  payoutMode?: RoundPayoutMode;
  requiredMultiple?: number;
  topMultiple: number;
}

export function CoinCard({ coin }: { coin: CoinWithStats }) {
  const callerPoolSol = Number((coin.totalFeePoolSol * 0.8).toFixed(2));
  const progress5xPct = Math.min(100, Math.round((coin.topMultiple / 5) * 100));
  const isPaying = coin.qualified5xCount > 0;

  return (
    <Link
      href={`/coin/${coin.mint}`}
      className="group flex flex-col justify-between rounded-lg border border-pump-border bg-pump-surface p-3 transition hover:border-pump-green/70 hover:bg-pump-card hover:shadow-[0_0_24px_rgba(20,241,149,0.08)]"
    >
      <div className="flex gap-3">
        {/* Square Pump.fun thumbnail */}
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md border border-pump-border bg-pump-surface">
          <img
            src={coin.imageUrl}
            alt={coin.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          <span
            className={`absolute bottom-1 left-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              coin.phase === "PUMPSWAP"
                ? "bg-pump-green text-[#0b0e11]"
                : "bg-black/80 text-pump-cyan"
            }`}
          >
            {coin.phase === "PUMPSWAP" ? "PUMPSWAP" : `${coin.bondingCurveProgress}% BOND`}
          </span>
        </div>

        {/* Right content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-[11px] text-pump-muted">
            <span className="truncate font-mono">
              by <span className="text-slate-300">{shortAddr(coin.creatorWallet, 3)}</span>
            </span>
            <span className="shrink-0 font-mono">{timeAgo(coin.createdAt)}</span>
          </div>

          <div className="mt-0.5 flex items-baseline gap-1.5">
            <h3 className="truncate text-sm font-bold text-white group-hover:text-pump-green">
              {coin.name}
            </h3>
            <span className="font-mono text-xs font-semibold text-pump-muted">
              ${coin.ticker}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="font-bold text-pump-green">
              mc {formatMc(coin.marketCap)}
            </span>
            <span className="rounded bg-pump-green/15 px-1.5 py-0.5 text-[11px] font-bold text-pump-green">
              pool {formatSol(callerPoolSol)}
            </span>
          </div>

          <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-slate-400">
            {coin.description}
          </p>
        </div>
      </div>

      {/* Bottom 5x Callout Status Bar */}
      <div className="mt-3 border-t border-pump-border/70 pt-2">
        <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
          <span className="flex items-center gap-1 text-slate-300">
            <Megaphone className="h-3 w-3 text-pump-muted" />
            {coin.calloutsCount} callout{coin.calloutsCount === 1 ? "" : "s"}
          </span>

          {isPaying ? (
            <span className="flex items-center gap-1 font-bold text-pump-green">
              <Zap className="h-3 w-3" />
              {coin.qualified5xCount} paying ({coin.topMultiple}x top)
            </span>
          ) : (
            <span className="flex items-center gap-1 text-pump-pink">
              <Flame className="h-3 w-3" />
              {coin.topMultiple > 0
                ? `${coin.topMultiple}x / 5x → $CALL if <5x`
                : "0 calls → $CALL buyback"}
            </span>
          )}
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-pump-surface">
          <div
            className={`h-full rounded-full transition-all ${
              isPaying ? "bg-pump-green" : "bg-pump-yellow"
            }`}
            style={{ width: `${Math.max(4, progress5xPct)}%` }}
          />
        </div>
      </div>
    </Link>
  );
}
