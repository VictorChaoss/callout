"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { formatCountdown, formatMc, formatSol, shortAddr, timeAgo } from "@/lib/format";
import type { FlywheelStats } from "@/lib/types";

export default function FlywheelPage() {
  const [stats, setStats] = useState<FlywheelStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [settling, setSettling] = useState(false);
  const [settleMsg, setSettleMsg] = useState("");
  const [countdown, setCountdown] = useState("--:--:--");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/flywheel");
      setStats(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!stats?.nextSettlementAt) return;
    const tick = () => setCountdown(formatCountdown(stats.nextSettlementAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [stats?.nextSettlementAt]);

  const triggerSettlement = async () => {
    setSettling(true);
    setSettleMsg("");
    try {
      const res = await fetch("/api/settle", { method: "POST" });
      const json = await res.json();
      setSettleMsg(
        `ROUND #${json.roundSettled} SETTLED · SWEPT ${formatSol(
          json.totalBuybackSol
        )} FROM ${json.buybacksExecuted.length} NON-2X COIN(S) → $CALLOUT BURNED.`
      );
      await load();
    } finally {
      setSettling(false);
    }
  };

  if (loading || !stats) {
    return (
      <div className="border border-white/[0.11] bg-[#07080a] p-12 text-center font-mono text-xs text-[#8a949e]">
        LOADING FLYWHEEL LEDGER...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.11] pb-6">
        <div>
          <div className="font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
            04 / $CALLOUT BUYBACK &amp; BURN ENGINE
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
            THE $CALLOUT FLYWHEEL
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#8a949e]">
            Coins that finish a 6h round without any verified 2x+ callouts automatically
            sweep 80% of their accrued Pump.fun &amp; PumpSwap creator fees into buying
            back and burning <span className="text-white">$CALLOUT</span>.
          </p>
        </div>

        <button
          onClick={triggerSettlement}
          disabled={settling}
          className="arch-btn arch-btn-accent"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${settling ? "animate-spin" : ""}`} />
          {settling ? "SETTLING ROUND..." : "SIMULATE ROUND SWEEP"}
        </button>
      </div>

      {settleMsg && (
        <div className="border border-[#14f195]/40 bg-[#14f195]/10 px-5 py-3.5 font-mono text-xs font-bold text-[#14f195]">
          {settleMsg}
        </div>
      )}

      {/* 4-Cell Institutional Flywheel Strip */}
      <div className="grid grid-cols-2 border border-white/[0.11] bg-[#07080a] lg:grid-cols-4">
        <div className="border-b border-r border-white/[0.11] p-5 lg:border-b-0">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e]">
            SOL SWEPT TO $CALLOUT
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#14f195]">
            {formatSol(stats.totalSolSweptToBuyback)}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            ACROSS {stats.currentRound - 1} ROUNDS
          </div>
        </div>

        <div className="border-b border-white/[0.11] p-5 lg:border-b-0 lg:border-r">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e]">
            $CALLOUT BURNED
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {(stats.totalCallBurned / 1_000_000).toFixed(2)}M
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#14f195]">
            MC {formatMc(stats.platformTokenMc)}
          </div>
        </div>

        <div className="border-r border-white/[0.11] p-5">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e]">
            PAID TO CALLERS
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {formatSol(stats.totalSolPaidToCallers)}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            {stats.totalQualified5xCalls} QUALIFIED CALLS
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e]">
            ROUND #{stats.currentRound} SWEEP
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {countdown}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            CA {shortAddr(stats.platformTokenMint, 5)}
          </div>
        </div>
      </div>

      {/* Institutional Buyback & Burn Table */}
      <section className="border border-white/[0.11] bg-[#07080a]">
        <div className="flex items-center justify-between border-b border-white/[0.11] px-5 py-3.5">
          <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-white uppercase">
            BUYBACK &amp; BURN LEDGER
          </span>
          <span className="font-mono text-[10px] tracking-[0.08em] text-[#8a949e]">
            AUTO-ROUTED VIA JUPITER
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/[0.11] text-[10px] tracking-[0.1em] text-[#8a949e] uppercase">
                <th className="px-5 py-3 font-medium">ROUND</th>
                <th className="px-4 py-3 font-medium">SOURCE COIN (&lt;2X)</th>
                <th className="px-4 py-3 font-medium">SOL SWEPT</th>
                <th className="px-4 py-3 font-medium">$CALLOUT BURNED</th>
                <th className="px-4 py-3 font-medium">TX</th>
                <th className="px-5 py-3 text-right font-medium">TIME</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {stats.recentBuybacks.map((bb) => (
                <tr key={bb.id} className="transition hover:bg-[#0d1014]">
                  <td className="px-5 py-3.5 text-[#525b66]">#{bb.roundNumber}</td>
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/coin/${bb.sourceMint}`}
                      className="font-bold text-white hover:text-[#14f195]"
                    >
                      ${bb.sourceTicker}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-white">{formatSol(bb.solSwept)}</td>
                  <td className="px-4 py-3.5 font-bold text-[#14f195]">
                    {bb.callTokensBought.toLocaleString()} $CALLOUT
                  </td>
                  <td className="px-4 py-3.5 text-[#8a949e]">
                    {shortAddr(bb.txSignature, 5)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-[#525b66]">
                    {timeAgo(bb.timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
