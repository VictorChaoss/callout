"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, SlidersHorizontal, Upload } from "lucide-react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Keypair, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { useActiveWallet } from "@/components/WalletContextProvider";
import { PLATFORM_TOKEN } from "@/lib/pump/constants";

type LiquidityPair = "SOL" | "USDC" | "CUSTOM";

export default function LaunchPage() {
  const router = useRouter();
  const { activeWallet } = useActiveWallet();
  const { connection } = useConnection();
  const { signTransaction, connected } = useWallet();

  const [name, setName] = useState("");
  const [ticker, setTicker] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [liquidityPair, setLiquidityPair] = useState<LiquidityPair>("SOL");
  const [customPairMint, setCustomPairMint] = useState("");
  const [initialBuySol, setInitialBuySol] = useState("0");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [website, setWebsite] = useState("");
  const [showSocials, setShowSocials] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("IMAGE MUST BE UNDER 4MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadedPreview(reader.result);
        setImageUrl("");
        setError("");
      }
    };
    reader.readAsDataURL(file);
  };

  const activeImage = uploadedPreview || imageUrl.trim() || null;

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setStatusMsg("");

    if (!activeWallet) {
      setError("CONNECT YOUR SOLANA WALLET FIRST.");
      return;
    }
    if (!name.trim() || !ticker.trim()) {
      setError("COIN NAME AND TICKER ARE REQUIRED.");
      return;
    }
    if (liquidityPair === "CUSTOM" && !customPairMint.trim()) {
      setError("ENTER A CUSTOM PAIR MINT OR SELECT SOL / USDC.");
      return;
    }

    setSubmitting(true);
    try {
      let mint: string | undefined;
      let vaultAddress: string | undefined;

      // If real Phantom/Solflare wallet is connected, prepare & sign real Pump.fun tx
      if (connected && signTransaction) {
        setStatusMsg("UPLOADING METADATA TO PUMP.FUN IPFS...");
        const prepRes = await fetch("/api/launch/prepare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            creatorWallet: activeWallet,
            name,
            ticker,
            description,
            imageUrl: activeImage || undefined,
            liquidityPair,
            customQuoteMint: liquidityPair === "CUSTOM" ? customPairMint : undefined,
            initialBuySol: Math.max(0, parseFloat(initialBuySol) || 0),
            twitter,
            telegram,
            website,
          }),
        });
        const prep = await prepRes.json();
        if (!prepRes.ok) {
          throw new Error(prep.error || "FAILED TO PREPARE PUMP.FUN TX");
        }

        mint = prep.mint;
        vaultAddress = prep.vaultAddress;

        if (prep.serializedTransactionBase64 && prep.mintSecretBase58) {
          setStatusMsg("AWAITING WALLET SIGNATURE...");
          const txBytes = Uint8Array.from(
            atob(prep.serializedTransactionBase64),
            (c) => c.charCodeAt(0)
          );
          const tx = VersionedTransaction.deserialize(txBytes);
          const mintKeypair = Keypair.fromSecretKey(
            bs58.decode(prep.mintSecretBase58)
          );
          tx.sign([mintKeypair]);
          const signedTx = await signTransaction(tx);

          setStatusMsg("BROADCASTING TO SOLANA MAINNET...");
          const sig = await connection.sendRawTransaction(signedTx.serialize(), {
            skipPreflight: false,
            maxRetries: 3,
          });
          await connection.confirmTransaction(sig, "confirmed");
        }
      }

      setStatusMsg("REGISTERING COIN IN $CALLOUT INDEX...");
      const res = await fetch("/api/coins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mint,
          vaultAddress,
          name,
          ticker,
          description,
          imageUrl: activeImage || undefined,
          quotePair: liquidityPair,
          quoteMint: liquidityPair === "CUSTOM" ? customPairMint : undefined,
          initialBuySol: Math.max(0, parseFloat(initialBuySol) || 0),
          creatorWallet: activeWallet,
          twitter,
          telegram,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "FAILED TO REGISTER COIN");
        return;
      }
      router.push(`/coin/${data.coin.mint}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "NETWORK ERROR WHILE LAUNCHING COIN"
      );
    } finally {
      setSubmitting(false);
      setStatusMsg("");
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="border-b border-white/[0.11] pb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[#8a949e] uppercase hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" /> BACK
        </Link>
        <div className="mt-3 font-mono text-[11px] tracking-[0.12em] text-[#14f195] uppercase">
          02 / LAUNCH ON PUMP.FUN
        </div>
        <h1 className="font-display mt-1 text-3xl font-extrabold tracking-[-0.02em] text-white">
          CREATE NEW COIN
        </h1>
      </div>

      <form
        onSubmit={handleLaunch}
        className="space-y-5 border border-white/[0.11] bg-[#07080a] p-6"
      >
        {/* Name & Ticker */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
              NAME *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Coin name"
              className="w-full rounded-[2px] border border-white/[0.14] bg-black px-3.5 py-2.5 text-sm text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
              TICKER *
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#525b66]">
                $
              </span>
              <input
                type="text"
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                placeholder="TICKER"
                maxLength={10}
                className="w-full rounded-[2px] border border-white/[0.14] bg-black py-2.5 pl-7 pr-3.5 font-mono text-sm uppercase text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
            DESCRIPTION
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your coin..."
            className="w-full rounded-[2px] border border-white/[0.14] bg-black px-3.5 py-2.5 text-sm text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
          />
        </div>

        {/* Image Upload */}
        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
            IMAGE
          </label>
          <label className="group flex cursor-pointer items-center gap-4 border border-dashed border-white/[0.16] bg-black p-3.5 transition hover:border-[#14f195]">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-white/10 bg-[#07080a]">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Upload className="h-4 w-4 text-[#8a949e] group-hover:text-[#14f195]" />
              )}
            </div>
            <div>
              <div className="font-mono text-xs font-semibold text-white">
                {activeImage ? "CHANGE IMAGE" : "UPLOAD PNG / JPG / GIF"}
              </div>
              <div className="font-mono text-[10px] text-[#525b66]">
                MAX 4MB · 1:1 RECOMMENDED
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {/* Pool Liquidity Pair (SOL / USDC / Custom) */}
        <div>
          <label className="mb-2 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
            POOL LIQUIDITY PAIR
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setLiquidityPair("SOL")}
              className={`flex items-center justify-center gap-2.5 border py-3.5 transition ${
                liquidityPair === "SOL"
                  ? "border-[#14f195] bg-[#14f195]/[0.1] text-white"
                  : "border-white/[0.12] bg-black text-[#8a949e] hover:border-white/30 hover:text-white"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5">
                  <defs>
                    <linearGradient id="solGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00FFA3" />
                      <stop offset="100%" stopColor="#DC1FFF" />
                    </linearGradient>
                  </defs>
                  <path
                    fill="url(#solGrad)"
                    d="M5.5 7.5h11.6l1.4-2H6.9l-1.4 2zm0 9h11.6l1.4-2H6.9l-1.4 2zm13-4.5H6.9l-1.4-2h11.6l1.4 2z"
                  />
                </svg>
              </span>
              <span className="font-mono text-xs font-bold">SOL</span>
            </button>

            <button
              type="button"
              onClick={() => setLiquidityPair("USDC")}
              className={`flex items-center justify-center gap-2.5 border py-3.5 transition ${
                liquidityPair === "USDC"
                  ? "border-[#14f195] bg-[#14f195]/[0.1] text-white"
                  : "border-white/[0.12] bg-black text-[#8a949e] hover:border-white/30 hover:text-white"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2775CA] font-mono text-[11px] font-extrabold text-white">
                $
              </span>
              <span className="font-mono text-xs font-bold">USDC</span>
            </button>

            <button
              type="button"
              onClick={() => setLiquidityPair("CUSTOM")}
              className={`flex items-center justify-center gap-2.5 border py-3.5 transition ${
                liquidityPair === "CUSTOM"
                  ? "border-[#14f195] bg-[#14f195]/[0.1] text-white"
                  : "border-white/[0.12] bg-black text-[#8a949e] hover:border-white/30 hover:text-white"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-[#14f195]">
                <SlidersHorizontal className="h-3 w-3" />
              </span>
              <span className="font-mono text-xs font-bold">CUSTOM</span>
            </button>
          </div>

          {liquidityPair === "CUSTOM" && (
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customPairMint}
                onChange={(e) => setCustomPairMint(e.target.value)}
                placeholder="Quote token mint address..."
                className="flex-1 rounded-[2px] border border-white/[0.14] bg-black px-3 py-2 font-mono text-xs text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
              <button
                type="button"
                onClick={() => setCustomPairMint(PLATFORM_TOKEN.MINT)}
                className="arch-btn shrink-0 py-2"
              >
                $CALLOUT
              </button>
            </div>
          )}
        </div>

        {/* Initial Dev Buy */}
        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.1em] text-[#8a949e] uppercase">
            INITIAL BUY (SOL, OPTIONAL)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={initialBuySol}
            onChange={(e) => setInitialBuySol(e.target.value)}
            placeholder="0.0"
            className="w-full rounded-[2px] border border-white/[0.14] bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-[#14f195]"
          />
        </div>

        {/* Collapsible Socials */}
        <div>
          <button
            type="button"
            onClick={() => setShowSocials(!showSocials)}
            className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#14f195] uppercase hover:underline"
          >
            {showSocials ? "− HIDE SOCIAL LINKS" : "+ ADD SOCIAL LINKS (OPTIONAL)"}
          </button>

          {showSocials && (
            <div className="mt-3 space-y-2.5">
              <input
                type="url"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="X / Twitter URL"
                className="w-full rounded-[2px] border border-white/[0.12] bg-black px-3 py-2 font-mono text-xs text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
              <input
                type="url"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="Telegram URL"
                className="w-full rounded-[2px] border border-white/[0.12] bg-black px-3 py-2 font-mono text-xs text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Website URL"
                className="w-full rounded-[2px] border border-white/[0.12] bg-black px-3 py-2 font-mono text-xs text-white placeholder-[#525b66] outline-none focus:border-[#14f195]"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="border border-red-500/40 bg-red-500/10 px-4 py-2.5 font-mono text-xs text-red-400">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="arch-btn arch-btn-accent w-full py-3.5"
        >
          {submitting ? statusMsg || "CREATING COIN..." : "CREATE COIN ON PUMP.FUN"}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>

        <div className="border-t border-white/[0.08] pt-3 text-center font-mono text-[10px] tracking-[0.06em] text-[#8a949e]">
          CREATOR FEES SPLIT ACROSS ALL VERIFIED CALLERS · AUTO $CALLOUT FLYWHEEL
        </div>
      </form>
    </div>
  );
}
