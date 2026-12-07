"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { formatCountdown, formatMc, formatSol, shortAddr, timeAgo } from "@/lib/format";
import type { CoinWithStats } from "@/components/CoinCard";
import type { FlywheelStats, NativeCallout } from "@/lib/types";

type FilterTab = "POOLS" | "PAYING_5X" | "PUMPSWAP" | "NEW";

export default function HomePage() {
  const [coins, setCoins] = useState<CoinWithStats[]>([]);
  const [callouts, setCallouts] = useState<NativeCallout[]>([]);
  const [flywheel, setFlywheel] = useState<FlywheelStats | null>(null);
  const [filter, setFilter] = useState<FilterTab>("POOLS");
  const [search, setSearch] = useState("");
  const [countdown, setCountdown] = useState("--:--:--");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [coinsRes, calloutsRes, fwRes] = await Promise.all([
          fetch("/api/coins"),
          fetch("/api/callouts"),
          fetch("/api/flywheel"),
        ]);
        const coinsData = await coinsRes.json();
        const calloutsData = await calloutsRes.json();
        const fwData = await fwRes.json();
        setCoins(coinsData.coins ?? []);
        setCallouts(calloutsData.callouts ?? []);
        setFlywheel(fwData);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!flywheel?.nextSettlementAt) return;
    const tick = () => setCountdown(formatCountdown(flywheel.nextSettlementAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [flywheel?.nextSettlementAt]);

  const filteredCoins = useMemo(() => {
    let list = [...coins];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.ticker.toLowerCase().includes(q) ||
          c.mint.toLowerCase().includes(q)
      );
    }

    switch (filter) {
      case "PAYING_5X":
        list = list
          .filter((c) => c.qualified5xCount > 0)
          .sort((a, b) => b.topMultiple - a.topMultiple);
        break;
      case "PUMPSWAP":
        list = list
          .filter((c) => c.phase === "PUMPSWAP")
          .sort((a, b) => b.totalFeePoolSol - a.totalFeePoolSol);
        break;
      case "NEW":
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      case "POOLS":
      default:
        list.sort((a, b) => b.totalFeePoolSol - a.totalFeePoolSol);
        break;
    }
    return list;
  }, [coins, filter, search]);

  return (
    <div className="space-y-12">
      {/* ===================================================================
          01 / ARCHITECTURAL STAGE TOP BAR (MAXI × NEW TEK EDITORIAL STYLE)
         =================================================================== */}
      <section className="border-b border-white/[0.11] pb-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          {/* Left: Index + Syne Display Title */}
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] font-medium tracking-[0.12em] text-[#14f195] uppercase">
              01 / PUMP.FUN NATIVE CALLOUT PROTOCOL
            </div>
            <h1 className="font-display mt-2.5 text-4xl font-extrabold leading-[0.96] tracking-[-0.02em] text-white sm:text-6xl">
              CALL 2X+.
              <br />
              SPLIT THE DEV FEES.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#8a949e]">
              Coins launched through <span className="text-white">$CALLOUT</span> deploy
              directly to Pump.fun and{" "}
              <span className="text-white">split creator fees across everyone</span> who
              calls a verified <span className="text-[#14f195]">2x+</span> every round
              (2.5× at 5x+, 4× at 10x+). Fees from coins that don&apos;t hit 2x roll back
              into <span className="text-white">boosting winning coin payouts</span> &amp;{" "}
              <span className="text-[#14f195]">$CALLOUT</span>.
            </p>
          </div>

          {/* Right: Crisp 1px Meta Cells + Architectural Actions */}
          <div className="flex flex-col items-start gap-4 lg:items-end">
            {flywheel && (
              <div className="grid w-full grid-cols-3 border border-white/[0.11] bg-[#07080a] lg:w-auto">
                <div className="border-r border-white/[0.11] px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="font-mono text-[8px] tracking-[0.1em] text-[#8a949e] uppercase sm:text-[9px]">
                    PAID TO CALLERS
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-[#14f195] sm:text-base">
                    {formatSol(flywheel.totalSolPaidToCallers)}
                  </div>
                </div>
                <div className="border-r border-white/[0.11] px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="font-mono text-[8px] tracking-[0.1em] text-[#8a949e] uppercase sm:text-[9px]">
                    SWEPT → $CALLOUT
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-white sm:text-base">
                    {formatSol(flywheel.totalSolSweptToBuyback)}
                  </div>
                </div>
                <div className="px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="font-mono text-[8px] tracking-[0.1em] text-[#8a949e] uppercase sm:text-[9px]">
                    ROUND #{flywheel.currentRound}
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-white sm:text-base">
                    {countdown}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/launch" className="arch-btn arch-btn-accent">
                LAUNCH COIN ON PUMP.FUN <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/claim" className="arch-btn">
                CLAIM CALLER SOL
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          02 / ACTIVE BOUNTY INDEX (1PX ARCHITECTURAL TABLE — ZERO SLOP)
         =================================================================== */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="font-mono text-[11px] font-medium tracking-[0.12em] text-[#8a949e] uppercase">
              02 / ACTIVE BOUNTY INDEX ({filteredCoins.length})
            </div>
            <h2 className="font-display mt-1 text-xl font-bold tracking-[0.01em] text-white">
              LIVE CREATOR FEE VAULTS
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "POOLS", label: "TOP VAULTS" },
                { id: "PAYING_5X", label: "5X+ PAYING" },
                { id: "PUMPSWAP", label: "PUMPSWAP" },
                { id: "NEW", label: "NEW" },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-[2px] border px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.09em] transition ${
                    active
                      ? "border-[#14f195] bg-[#14f195]/10 text-[#14f195]"
                      : "border-white/[0.11] bg-transparent text-[#8a949e] hover:border-white/30 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#525b66]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="SEARCH CA / TICKER"
                className="w-44 rounded-[2px] border border-white/[0.11] bg-[#07080a] py-1.5 pl-7 pr-2.5 font-mono text-[10px] tracking-[0.06em] text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-white/[0.11] bg-[#07080a]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.11] font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">SPECIMEN / CA</th>
                <th className="px-4 py-3 font-medium">PHASE</th>
                <th className="px-4 py-3 text-right font-medium">MARKET CAP</th>
                <th className="px-4 py-3 text-right font-medium">CALLER VAULT</th>
                <th className="px-4 py-3 text-right font-medium">5X STATUS</th>
                <th className="px-4 py-3 text-right font-medium">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center font-mono text-xs text-[#8a949e]"
                  >
                    LOADING VAULTS...
                  </td>
                </tr>
              ) : filteredCoins.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center font-mono text-xs text-[#8a949e]"
                  >
                    NO COINS FOUND.
                  </td>
                </tr>
              ) : (
                filteredCoins.map((coin, i) => {
                  const callerPoolSol = Number((coin.totalFeePoolSol * 0.8).toFixed(2));
                  const reqMult = coin.requiredMultiple ?? 5;
                  const mode = coin.payoutMode ?? "BUYBACK_CALLOUT";
                  const isPaying = mode !== "BUYBACK_CALLOUT";
                  const runwayPct = Math.min(
                    100,
                    Math.max(4, (coin.topMultiple / reqMult) * 100)
                  );

                  const statusLabel =
                    mode === "HIGH_MC_2X"
                      ? `${coin.topMultiple}x · 2x TIER`
                      : mode === "PRIMARY_5X"
                        ? `${coin.topMultiple}x · 5x TIER`
                        : mode === "WATERFALL_2X"
                          ? `${coin.topMultiple}x · 2x FALLBACK`
                          : coin.topMultiple > 0
                            ? `${coin.topMultiple}x / ${reqMult}x`
                            : "0 CALLS";

                  return (
                    <tr
                      key={coin.mint}
                      className="group transition hover:bg-[#0d1014]"
                    >
                      <td className="px-4 py-4 font-mono text-xs text-[#525b66]">
                        {String(i + 1).padStart(2, "0")}
                      </td>
                      <td className="px-4 py-4">
                        <Link href={`/coin/${coin.mint}`} className="block">
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm font-semibold text-white group-hover:text-[#14f195]">
                              {coin.name}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#8a949e]">
                              ${coin.ticker}
                            </span>
                            {coin.marketCap >= 250_000 && (
                              <span className="border border-[#14f195]/30 px-1 py-0.5 font-mono text-[9px] font-bold text-[#14f195]">
                                2X MC TIER
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[#525b66]">
                            {shortAddr(coin.mint, 6)} · {timeAgo(coin.createdAt)} ·{" "}
                            {coin.calloutsCount} CALLS
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-4 font-mono text-[11px]">
                        {coin.phase === "PUMPSWAP" ? (
                          <span className="text-white">PUMPSWAP</span>
                        ) : (
                          <span className="text-[#8a949e]">
                            CURVE {coin.bondingCurveProgress}%
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-white">
                        {formatMc(coin.marketCap)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-bold text-[#14f195]">
                        {formatSol(callerPoolSol)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="inline-block w-40">
                          <div className="flex justify-between font-mono text-[10px]">
                            <span
                              className={
                                isPaying
                                  ? "font-bold text-[#14f195]"
                                  : "text-[#8a949e]"
                              }
                            >
                              {statusLabel}
                            </span>
                            <span className="text-[#525b66]">
                              {isPaying ? `${coin.qualified5xCount}W` : "→ BURN"}
                            </span>
                          </div>
                          <div className="mt-1.5 h-[2px] w-full bg-white/[0.08]">
                            <div
                              className={
                                isPaying ? "h-full bg-[#14f195]" : "h-full bg-white/40"
                              }
                              style={{ width: `${runwayPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/coin/${coin.mint}`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-[#8a949e] transition group-hover:text-white"
                        >
                          OPEN <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ===================================================================
          03 / LIVE NATIVE PUMP.FUN CALLOUTS & $CALLOUT BURN SPLIT
         =================================================================== */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Live Native Callouts */}
        <div className="border border-white/[0.11] bg-[#07080a] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/[0.11] px-5 py-3.5">
            <span className="font-mono text-[11px] font-medium tracking-[0.12em] text-white uppercase">
              03 / LIVE NATIVE PUMP.FUN CALLOUTS
            </span>
            <span className="font-mono text-[10px] tracking-[0.08em] text-[#8a949e]">
              5M TWAP VERIFIED
            </span>
          </div>

          <div className="divide-y divide-white/[0.07]">
            {callouts.slice(0, 5).map((c) => (
              <Link
                key={c.id}
                href={`/coin/${c.mint}`}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-[#0d1014]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-white">
                      {c.callerHandle}
                    </span>
                    <span className="font-mono text-[10px] text-[#525b66]">
                      ON ${c.coinTicker} · {timeAgo(c.createdAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#8a949e]">
                    ENTRY {formatMc(c.entryMc)} → {formatMc(c.currentMc)}
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono">
                  {c.status === "DISQUALIFIED" ? (
                    <>
                      <div className="text-xs font-bold text-red-400">
                        FORFEITED
                      </div>
                      <div className="text-[10px] text-[#8a949e]">
                        {c.disqualifiedReason === "DUMPED_ON_CALL"
                          ? "DUMPED <15M · 0 SOL"
                          : c.disqualifiedReason ?? "DISQUALIFIED"}
                      </div>
                    </>
                  ) : c.status === "PAID" && c.claimTx ? (
                    <>
                      <div className="text-sm font-bold text-[#14f195]">
                        PAID {formatSol(c.claimedSol)}
                      </div>
                      <a
                        href={`https://solscan.io/tx/${c.claimTx}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[10px] text-[#8a949e] underline hover:text-white"
                      >
                        SOLSCAN TX ↗
                      </a>
                    </>
                  ) : (
                    <>
                      <div
                        className={`text-sm font-bold ${
                          c.estimatedPayoutSol > 0 ? "text-[#14f195]" : "text-white"
                        }`}
                      >
                        {c.currentMultiple}x
                      </div>
                      <div className="text-[10px] text-[#8a949e]">
                        {c.estimatedPayoutSol > 0
                          ? `EST. +${formatSol(c.estimatedPayoutSol)}`
                          : "TRACKING"}
                      </div>
                    </>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Right 5 Cols: $CALLOUT Flywheel Sink */}
        <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-white/[0.11] px-5 py-3.5">
              <span className="font-mono text-[11px] font-medium tracking-[0.12em] text-white uppercase">
                04 / $CALLOUT BUYBACK SINK
              </span>
              <Link
                href="/flywheel"
                className="font-mono text-[10px] font-semibold tracking-[0.08em] text-[#14f195] hover:underline"
              >
                LEDGER ↗
              </Link>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {(flywheel?.recentBuybacks ?? []).slice(0, 4).map((bb) => (
                <div
                  key={bb.id}
                  className="flex items-center justify-between px-5 py-3.5 font-mono"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      ${bb.sourceTicker}{" "}
                      <span className="font-normal text-[#525b66]">
                        · R#{bb.roundNumber} (&lt;5X)
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#8a949e]">
                      {bb.callTokensBought.toLocaleString()} $CALLOUT BURNED
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-[#14f195]">
                      {formatSol(bb.solSwept)}
                    </div>
                    <div className="text-[10px] text-[#525b66]">
                      {timeAgo(bb.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.11] p-5">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#8a949e]">FEE ARCHITECTURE</span>
              <span className="text-white">SHARED CALLER POOL · 2X FALLBACK · BURN</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
