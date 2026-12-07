"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, Copy } from "lucide-react";
import { CoinChart } from "@/components/CoinChart";
import { formatCountdown, formatMc, formatSol, shortAddr, timeAgo } from "@/lib/format";
import type { Coin, NativeCallout } from "@/lib/types";
import type { RoundPayoutMode } from "@/lib/pump/fees-engine";

interface CoinDetailResponse {
  coin: Coin;
  callouts: NativeCallout[];
  distribution: {
    payoutMode: RoundPayoutMode;
    requiredMultiple: number;
    totalPoolSol: number;
    callerPoolSol: number;
    devShareSol: number;
    platformShareSol: number;
    buybackSol: number;
  };
}

export default function CoinDetailPage() {
  const params = useParams();
  const mint = String(params?.mint ?? "");
  const [data, setData] = useState<CoinDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState("--:--:--");

  useEffect(() => {
    if (!mint) return;
    let cancelled = false;
    const load = async () => {
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch(`/api/coins/${mint}`, { cache: "no-store" });
            if (res.ok) {
              const json = await res.json();
              if (!cancelled) setData(json);
              return;
            }
            if (res.status === 404 && attempt === 0) {
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            if (res.status >= 500 && attempt < 2) {
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            break;
          } catch {
            if (attempt < 2) {
              await new Promise((r) => setTimeout(r, 1200));
            }
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [mint]);

  useEffect(() => {
    if (!data?.coin.roundEndsAt) return;
    const tick = () => setCountdown(formatCountdown(data.coin.roundEndsAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [data?.coin.roundEndsAt]);

  const copyCa = () => {
    if (!mint) return;
    navigator.clipboard.writeText(mint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSimulatePump = async (multiplier: number) => {
    if (!mint) return;
    const res = await fetch(`/api/coins/${mint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ multiplier }),
    });
    if (res.ok) {
      setData(await res.json());
    }
  };

  if (loading) {
    return (
      <div className="border border-white/[0.11] bg-[#07080a] p-12 text-center font-mono text-xs text-[#8a949e]">
        LOADING SPECIMEN DOSSIER...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="border border-white/[0.11] bg-[#07080a] p-12 text-center">
        <p className="font-mono text-xs text-[#8a949e]">SPECIMEN NOT FOUND.</p>
        <Link href="/" className="arch-btn mt-4">
          ← BACK TO INDEX
        </Link>
      </div>
    );
  }

  const { coin, callouts, distribution } = data;
  const isPaying = distribution.payoutMode !== "BUYBACK_CALLOUT";

  const modeLabel =
    distribution.payoutMode === "HIGH_MC_2X"
      ? "2X HIGH-MC TIER ($250K+)"
      : distribution.payoutMode === "PRIMARY_5X"
        ? "5X PRIMARY TIER"
        : distribution.payoutMode === "WATERFALL_2X"
          ? "2X END-OF-ROUND FALLBACK"
          : "0 QUALIFIED → $CALLOUT BURN";

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.11] pb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[#8a949e] uppercase hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" /> BACK TO BOUNTY INDEX
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={copyCa}
            className="arch-btn py-2"
            title="Copy Contract Address"
          >
            CA {shortAddr(coin.mint, 6)}
            {copied ? (
              <Check className="h-3 w-3 text-[#14f195]" />
            ) : (
              <Copy className="h-3 w-3 text-[#8a949e]" />
            )}
          </button>

          <a
            href={`https://pump.fun/coin/${coin.mint}`}
            target="_blank"
            rel="noreferrer"
            className="arch-btn arch-btn-accent py-2"
          >
            CALL ON PUMP.FUN <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Specimen Title + Description */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
            01 / SPECIMEN DOSSIER · {modeLabel}
          </div>
          <div className="mt-1.5 flex items-baseline gap-3">
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-5xl">
              {coin.name}
            </h1>
            <span className="font-mono text-lg font-bold text-[#8a949e]">
              ${coin.ticker}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-[#8a949e]">{coin.description}</p>
        </div>

        <div className="font-mono text-[11px] text-[#8a949e]">
          CREATOR <span className="text-white">{shortAddr(coin.creatorWallet, 5)}</span> ·
          VAULT <span className="text-white">{shortAddr(coin.vaultAddress, 5)}</span>
        </div>
      </div>

      {/* Live Price Chart with Plotted Caller Entry Pins */}
      <CoinChart
        ticker={coin.ticker}
        currentMc={coin.marketCap}
        requiredMultiple={distribution.requiredMultiple}
        callouts={callouts}
        onSimulatePump={handleSimulatePump}
      />

      {/* 4-Cell Institutional Vault Readout */}
      <div className="grid grid-cols-2 border border-white/[0.11] bg-[#07080a] lg:grid-cols-4">
        <div className="border-b border-r border-white/[0.11] p-5 lg:border-b-0">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
            MARKET CAP
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {formatMc(coin.marketCap)}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            {coin.phase === "PUMPSWAP"
              ? "PUMPSWAP GRADUATED"
              : `BONDING CURVE ${coin.bondingCurveProgress}%`}
          </div>
        </div>

        <div className="border-b border-white/[0.11] p-5 lg:border-b-0 lg:border-r">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
            {isPaying ? "SHARED CALLER VAULT" : "SWEEPS → $CALLOUT BURN"}
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#14f195]">
            {formatSol(isPaying ? distribution.callerPoolSol : distribution.buybackSol)}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            CURVE {formatSol(coin.bondingCurveFeesSol)} · SWAP{" "}
            {formatSol(coin.pumpSwapFeesSol)}
          </div>
        </div>

        <div className="border-r border-white/[0.11] p-5">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
            24H VOLUME / HOLDERS
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {formatMc(coin.volume24h)}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            {coin.holders.toLocaleString()} HOLDERS · LIFETIME PAID{" "}
            {formatSol(coin.lifetimeFeesPaidSol)}
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-[10px] tracking-[0.11em] text-[#8a949e] uppercase">
            ROUND #{coin.roundNumber} SETTLEMENT
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white">
            {countdown}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#525b66]">
            10% DEV ({formatSol(distribution.devShareSol)}) · 10% PAD
          </div>
        </div>
      </div>

      {/* 02 / Native Pump.fun Callouts Table */}
      <section className="border border-white/[0.11] bg-[#07080a]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.11] px-5 py-3.5">
          <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-white uppercase">
            02 / NATIVE PUMP.FUN CALLOUTS ({callouts.length})
          </span>
          <span className="font-mono text-[10px] tracking-[0.08em] text-[#8a949e]">
            5M TWAP · NO-DUMP 15M · √MULTIPLE EQUALITY CAP
          </span>
        </div>

        {callouts.length === 0 ? (
          <div className="p-12 text-center font-mono text-xs text-[#8a949e]">
            NO NATIVE PUMP.FUN CALLOUTS DETECTED YET. CALL ${coin.ticker} ON PUMP.FUN TO
            CAPTURE 80% OF FEES.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.11] font-mono text-[10px] tracking-[0.1em] text-[#8a949e] uppercase">
                  <th className="px-5 py-3 font-medium">CALLER</th>
                  <th className="px-4 py-3 font-medium">ENTRY MC</th>
                  <th className="px-4 py-3 font-medium">MULTIPLE</th>
                  <th className="px-4 py-3 font-medium">HIT RATE</th>
                  <th className="px-4 py-3 font-medium">STATUS</th>
                  <th className="px-5 py-3 text-right font-medium">EST. PAYOUT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] font-mono text-xs">
                {callouts.map((c) => (
                  <tr key={c.id} className="transition hover:bg-[#0d1014]">
                    <td className="px-5 py-4">
                      <div className="font-bold text-white">{c.callerHandle}</div>
                      <div className="mt-0.5 text-[10px] text-[#525b66]">
                        {shortAddr(c.callerWallet, 4)} · {timeAgo(c.createdAt)}
                      </div>
                      <p className="mt-1 max-w-sm truncate font-sans text-xs text-[#8a949e]">
                        &ldquo;{c.thesis}&rdquo;
                      </p>
                    </td>
                    <td className="px-4 py-4 text-white">{formatMc(c.entryMc)}</td>
                    <td className="px-4 py-4">
                      <span
                        className={
                          c.status === "DISQUALIFIED"
                            ? "text-[#525b66] line-through"
                            : c.estimatedPayoutSol > 0
                              ? "font-bold text-[#14f195]"
                              : "text-white"
                        }
                      >
                        {c.currentMultiple}x
                      </span>
                      <div className="text-[10px] text-[#525b66]">
                        PEAK {c.peakMultiple}x
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#8a949e]">
                      {Math.round(c.callerHitRate * 100)}%
                    </td>
                    <td className="px-4 py-4">
                      {c.status === "DISQUALIFIED" ? (
                        <span className="border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">
                          FORFEITED ·{" "}
                          {c.disqualifiedReason === "DUMPED_ON_CALL"
                            ? "DUMPED <15M"
                            : c.disqualifiedReason}
                        </span>
                      ) : c.status === "PAID" ? (
                        <div className="flex items-center gap-2">
                          <span className="border border-[#14f195]/40 bg-[#14f195]/10 px-2 py-0.5 text-[10px] font-bold text-[#14f195]">
                            PAID
                          </span>
                          {c.claimTx && (
                            <a
                              href={`https://solscan.io/tx/${c.claimTx}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] text-[#8a949e] underline hover:text-white"
                            >
                              TX ↗
                            </a>
                          )}
                        </div>
                      ) : c.estimatedPayoutSol > 0 ? (
                        <span className="border border-[#14f195]/40 bg-[#14f195]/10 px-2 py-0.5 text-[10px] font-bold text-[#14f195]">
                          QUALIFIED
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#525b66]">TRACKING</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right font-bold">
                      {c.status === "DISQUALIFIED" ? (
                        <span className="text-red-400">0.000 SOL</span>
                      ) : c.status === "PAID" ? (
                        <span className="text-white">{formatSol(c.claimedSol)}</span>
                      ) : c.estimatedPayoutSol > 0 ? (
                        <span className="text-[#14f195]">
                          +{formatSol(c.estimatedPayoutSol)}
                        </span>
                      ) : (
                        <span className="text-[#525b66]">0.000 SOL</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
