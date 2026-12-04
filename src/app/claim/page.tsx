"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Share2 } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import bs58 from "bs58";
import { useActiveWallet } from "@/components/WalletContextProvider";
import { formatMc, formatSol, shortAddr } from "@/lib/format";
import type { NativeCallout } from "@/lib/types";

interface ClaimResponse {
  wallet: string;
  claimableSol: number;
  claimedSol: number;
  callouts: NativeCallout[];
}

export default function ClaimPage() {
  const { activeWallet, activeHandle, demoMode } = useActiveWallet();
  const { signMessage, connected } = useWallet();
  const [data, setData] = useState<ClaimResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [banner, setBanner] = useState("");
  const [flexCallout, setFlexCallout] = useState<NativeCallout | null>(null);
  const [copiedTweet, setCopiedTweet] = useState(false);

  const loadClaims = useCallback(async () => {
    if (!activeWallet) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/claim?wallet=${encodeURIComponent(activeWallet)}`);
      const json = await res.json();
      setData(json);
      if (!flexCallout && json.callouts?.length > 0) {
        const best = json.callouts.find((c: NativeCallout) => c.estimatedPayoutSol > 0);
        if (best) setFlexCallout(best);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWallet, flexCallout]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const handleClaim = async (calloutId?: string) => {
    if (!activeWallet) return;
    setClaiming(true);
    setBanner("");
    try {
      let message: string | undefined;
      let signature: string | undefined;

      if (connected && signMessage) {
        message = `CLAIM $CALLOUT REWARDS\nWallet: ${activeWallet}\nTimestamp: ${Date.now()}`;
        const sigBytes = await signMessage(new TextEncoder().encode(message));
        signature = bs58.encode(sigBytes);
      }

      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet: activeWallet, calloutId, message, signature }),
      });
      const result = await res.json();
      if (!res.ok) {
        setBanner(result.error || "CLAIM FAILED");
        return;
      }
      if (result.claimedTotalSol > 0) {
        setBanner(
          `CLAIMED ${formatSol(result.claimedTotalSol)} · TX ${shortAddr(
            result.txSignature,
            6
          )}`
        );
        await loadClaims();
      }
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "CLAIM CANCELLED");
    } finally {
      setClaiming(false);
    }
  };

  const copyFlexTweet = (c: NativeCallout) => {
    const sol = c.claimed ? c.claimedSol : c.estimatedPayoutSol;
    const text = `just got paid ${formatSol(sol)} in pump.fun dev fees for calling $${
      c.coinTicker
    } at ${formatMc(c.entryMc)} (${c.peakMultiple}x) on $CALLOUT.\n\nno KOL upfronts. just call winners on pump.fun & split the dev fees.`;
    navigator.clipboard.writeText(text);
    setCopiedTweet(true);
    setTimeout(() => setCopiedTweet(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.11] pb-6">
        <div>
          <div className="font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
            03 / CALLER PAYOUT TERMINAL
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
            CLAIM DEV FEE REWARDS
          </h1>
        </div>

        {demoMode && (
          <div className="border border-[#14f195]/40 bg-[#14f195]/10 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-[#14f195]">
            PREVIEW WALLET: {activeHandle} ({shortAddr(activeWallet, 4)})
          </div>
        )}
      </div>

      {banner && (
        <div className="border border-[#14f195]/40 bg-[#14f195]/10 px-5 py-3.5 font-mono text-xs font-bold text-[#14f195]">
          {banner}
        </div>
      )}

      {!activeWallet ? (
        <div className="border border-white/[0.11] bg-[#07080a] p-14 text-center">
          <p className="font-mono text-xs font-bold text-white">
            CONNECT YOUR SOLANA WALLET TO INSPECT CLAIMABLE SOL
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#8a949e]">
            EVERY VERIFIED 5X+ (OR 2X+ ABOVE $250K MC) NATIVE PUMP.FUN CALLOUT SPLITS THE FEE POOL.
          </p>
        </div>
      ) : loading ? (
        <div className="border border-white/[0.11] bg-[#07080a] p-12 text-center font-mono text-xs text-[#8a949e]">
          INDEXING WALLET CALLOUTS...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Claimable Vault */}
            <div className="flex flex-col justify-between border border-white/[0.11] bg-[#07080a] p-7 lg:col-span-7">
              <div>
                <div className="font-mono text-[10px] tracking-[0.12em] text-[#8a949e] uppercase">
                  AVAILABLE TO CLAIM (SHARED CALLER POOL)
                </div>
                <div className="mt-2 font-mono text-5xl font-bold tracking-tight text-[#14f195]">
                  {formatSol(data?.claimableSol ?? 0)}
                </div>
                <div className="mt-3 font-mono text-xs text-[#8a949e]">
                  LIFETIME CLAIMED:{" "}
                  <span className="text-white">{formatSol(data?.claimedSol ?? 0)}</span>
                </div>
              </div>

              <div className="mt-7">
                <button
                  onClick={() => handleClaim()}
                  disabled={claiming || !data || data.claimableSol <= 0}
                  className="arch-btn arch-btn-accent px-8 py-3 disabled:opacity-40"
                >
                  {claiming ? "SETTLING ON-CHAIN..." : "CLAIM ALL SOL"}
                </button>
              </div>
            </div>

            {/* Architectural Payout Receipt / Flex Card */}
            {flexCallout && (
              <div className="flex flex-col justify-between border border-[#14f195]/35 bg-[#07080a] p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between border-b border-white/[0.11] pb-3 font-mono text-[10px] tracking-[0.12em] text-[#14f195]">
                    <span>$CALLOUT PAYOUT RECEIPT</span>
                    <span>VERIFIED 5M TWAP</span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <div>
                      <div className="font-display text-2xl font-extrabold text-white">
                        ${flexCallout.coinTicker}
                      </div>
                      <div className="font-mono text-[11px] text-[#8a949e]">
                        CALLER {flexCallout.callerHandle} · ENTRY{" "}
                        {formatMc(flexCallout.entryMc)}
                      </div>
                    </div>
                    <div className="font-mono text-2xl font-bold text-[#14f195]">
                      {flexCallout.peakMultiple}x
                    </div>
                  </div>

                  <div className="mt-5 border-t border-dashed border-white/[0.14] pt-4">
                    <div className="font-mono text-[10px] text-[#8a949e]">
                      DEV FEES EARNED
                    </div>
                    <div className="mt-1 font-mono text-3xl font-bold text-white">
                      {formatSol(
                        flexCallout.claimed
                          ? flexCallout.claimedSol
                          : flexCallout.estimatedPayoutSol
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => copyFlexTweet(flexCallout)}
                  className="arch-btn mt-6 w-full py-2.5"
                >
                  {copiedTweet ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#14f195]" /> COPIED FOR X
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" /> COPY FLEX RECEIPT FOR X
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Wallet Callouts Table */}
          <section className="border border-white/[0.11] bg-[#07080a]">
            <div className="border-b border-white/[0.11] px-5 py-3.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-white uppercase">
              YOUR NATIVE PUMP.FUN CALLOUTS ({data?.callouts.length ?? 0})
            </div>

            <div className="divide-y divide-white/[0.07]">
              {(data?.callouts ?? []).map((c) => (
                <div
                  key={c.id}
                  onClick={() => setFlexCallout(c)}
                  className="flex cursor-pointer flex-col justify-between gap-3 px-5 py-4 transition hover:bg-[#0d1014] sm:flex-row sm:items-center"
                >
                  <div>
                    <Link
                      href={`/coin/${c.mint}`}
                      className="text-sm font-semibold text-white hover:text-[#14f195]"
                    >
                      {c.coinName}{" "}
                      <span className="font-mono text-xs text-[#8a949e]">
                        ${c.coinTicker}
                      </span>
                    </Link>
                    <div className="mt-0.5 font-mono text-[11px] text-[#8a949e]">
                      ENTRY {formatMc(c.entryMc)} → {formatMc(c.currentMc)} (PEAK{" "}
                      {c.peakMultiple}x)
                    </div>
                  </div>

                  <div className="flex items-center gap-4 font-mono">
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#14f195]">
                        {formatSol(c.claimed ? c.claimedSol : c.estimatedPayoutSol)}
                      </div>
                      <div className="text-[10px] text-[#525b66]">
                        {c.claimed
                          ? "CLAIMED"
                          : c.estimatedPayoutSol > 0
                            ? "READY TO CLAIM"
                            : "TRACKING"}
                      </div>
                    </div>

                    {!c.claimed && c.estimatedPayoutSol > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClaim(c.id);
                        }}
                        disabled={claiming}
                        className="arch-btn arch-btn-accent py-1.5"
                      >
                        CLAIM
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
