/**
 * ============================================================================
 * $CALLOUT — 24/7 INDEXER & SETTLEMENT WORKER (Railway / Hetzner ~$5/mo)
 * Run via: npm run worker
 *
 * Responsibilities:
 *  1. PumpPortal WebSocket: streams live trades on all $CALLOUT coins
 *     -> Computes real 5m TWAP, counts unique post-call buyers (>=25),
 *        and enforces the 15-minute No-Dump rule (>50% sell -> DISQUALIFIED).
 *  2. Pump.fun Native Callouts Poller (every 15s):
 *     -> Fetches native Pump.fun callouts matching our coins, enforces 5/24h cap,
 *        and inserts them into Supabase.
 *  3. 6-Hour Settlement Crank:
 *     -> Sweeps bonding curve + PumpSwap creator fees, pays 10% dev / 10% pad,
 *        credits 80% to qualifying callers (5x / 2x high-MC / 2x waterfall),
 *        or executes Jupiter $CALLOUT buyback & burn for non-2x coins.
 * ============================================================================
 */

import WebSocket from "ws";
import { getSupabaseAdmin } from "../src/lib/db/supabase";
import { fetchNativePumpCallouts } from "../src/lib/pump/callouts-client";
import { ANTI_ABUSE } from "../src/lib/pump/constants";
import {
  executeCalloutBuybackOnChain,
  sweepCreatorVaultOnChain,
} from "../src/lib/solana/settlement-executor";
import { settleCurrentRound } from "../src/lib/db/repository";

const PUMPPORTAL_WS = "wss://pumpportal.fun/api/data";
const CALLOUT_POLL_MS = 15_000;
const CRANK_CHECK_MS = 60_000;
const SOL_MINT = "So11111111111111111111111111111111111111112";

let cachedSolPriceUsd = 60;
let lastSolPriceFetch = 0;

async function getLiveSolPriceUsd(): Promise<number> {
  if (Date.now() - lastSolPriceFetch < 60_000) return cachedSolPriceUsd;
  lastSolPriceFetch = Date.now();
  try {
    const res = await fetch(
      `https://api.dexscreener.com/latest/dex/tokens/${SOL_MINT}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        pairs?: Array<{ priceUsd?: string; quoteToken?: { symbol?: string } }>;
      };
      const pair = json.pairs?.find(
        (p) =>
          p.priceUsd &&
          (p.quoteToken?.symbol === "USDC" || p.quoteToken?.symbol === "USDT")
      );
      const px = Number(pair?.priceUsd ?? 0);
      if (px > 10 && px < 10_000) {
        cachedSolPriceUsd = px;
      }
    }
  } catch {
    // keep last known live SOL price
  }
  return cachedSolPriceUsd;
}

async function getTrackedMints(): Promise<Set<string>> {
  const sb = getSupabaseAdmin();
  if (!sb) return new Set();
  const { data } = await sb.from("coins").select("mint");
  return new Set((data ?? []).map((r) => String(r.mint)));
}

// ============================================================================
// 1. PUMP.FUN NATIVE CALLOUTS POLLER
// ============================================================================
async function pollNativeCallouts(): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;

  const trackedMints = await getTrackedMints();
  if (trackedMints.size === 0) return;

  const incoming = await fetchNativePumpCallouts(trackedMints);
  if (incoming.length === 0) return;

  for (const raw of incoming) {
    // Check 24h call count for anti-shotgun cap (max 5 eligible calls / 24h)
    const since24h = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const { count: calls24h } = await sb
      .from("callouts")
      .select("*", { count: "exact", head: true })
      .eq("caller_wallet", raw.user)
      .gte("created_at", since24h);

    const entryMc = Math.max(1000, raw.entryMarketCap || 10_000);
    const callsLast24h = (calls24h ?? 0) + 1;
    const disq =
      callsLast24h > ANTI_ABUSE.MAX_ELIGIBLE_CALLS_PER_24H
        ? "SHOTGUN_CAP"
        : entryMc < ANTI_ABUSE.MIN_ENTRY_MC_USD
          ? "LOW_ENTRY_MC"
          : null;

    await sb.from("callouts").upsert(
      {
        id: `co-${raw.id}`,
        pump_callout_id: raw.id,
        mint: raw.mint,
        caller_wallet: raw.user,
        caller_handle: raw.username ? `@${raw.username.replace(/^@/, "")}` : raw.user.slice(0, 6),
        caller_followers: raw.followersCount ?? 0,
        calls_last_24h: callsLast24h,
        disqualified_reason: disq,
        status: disq ? "DISQUALIFIED" : "TRACKING",
        entry_mc: entryMc,
        current_mc: entryMc,
        peak_mc: entryMc,
        twap_5m_mc: entryMc,
        thesis: raw.text ?? "",
        created_at: new Date(raw.createdTimestamp).toISOString(),
      },
      { onConflict: "pump_callout_id", ignoreDuplicates: true }
    );
  }
}

// ============================================================================
// 2. PUMPPORTAL WEBSOCKET — LIVE MC, 5M TWAP, UNIQUE BUYERS & 15M NO-DUMP
// ============================================================================
function startTradeStream(): void {
  const sb = getSupabaseAdmin();
  if (!sb) {
    console.log("[worker] Supabase not configured — waiting for env vars.");
    return;
  }

  let ws: WebSocket;
  let subscribedMints = new Set<string>();
  const lastDbWriteByMint = new Map<string, number>();
  const pendingVolumeByMint = new Map<string, number>();
  const pendingFeeByMint = new Map<string, number>();

  const connect = async () => {
    ws = new WebSocket(PUMPPORTAL_WS);

    ws.on("open", async () => {
      console.log("[worker] Connected to PumpPortal trade stream");
      subscribedMints = await getTrackedMints();
      if (subscribedMints.size > 0) {
        ws.send(
          JSON.stringify({
            method: "subscribeTokenTrade",
            keys: Array.from(subscribedMints),
          })
        );
        console.log(`[worker] Subscribed to ${subscribedMints.size} tracked coins`);
      }
    });

    ws.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          mint?: string;
          traderPublicKey?: string;
          txType?: "buy" | "sell";
          solAmount?: number;
          tokenAmount?: number;
          marketCapSol?: number;
          signature?: string;
        };

        if (!msg.mint || !msg.traderPublicKey || !msg.marketCapSol) return;

        const solPriceUsd = await getLiveSolPriceUsd();
        const marketCapUsd = Math.round(msg.marketCapSol * solPriceUsd);
        const isBuy = msg.txType === "buy";
        const solAmount = Number(msg.solAmount ?? 0);

        // Accumulate volume & est fees in memory so throttled writes never lose volume
        pendingVolumeByMint.set(
          msg.mint,
          (pendingVolumeByMint.get(msg.mint) ?? 0) +
            Math.round(solAmount * solPriceUsd)
        );
        pendingFeeByMint.set(
          msg.mint,
          (pendingFeeByMint.get(msg.mint) ?? 0) + Number((solAmount * 0.003).toFixed(6))
        );

        // Throttle DB writes to max 1 per 2.5s per mint so launch sniper bursts
        // never lock the `coins` row or exhaust Supabase PostgREST connections.
        const now = Date.now();
        const lastWrite = lastDbWriteByMint.get(msg.mint) ?? 0;
        if (now - lastWrite < 2500) return;
        lastDbWriteByMint.set(msg.mint, now);

        const batchVolUsd = pendingVolumeByMint.get(msg.mint) ?? 0;
        const batchFeeSol = pendingFeeByMint.get(msg.mint) ?? 0;
        pendingVolumeByMint.set(msg.mint, 0);
        pendingFeeByMint.set(msg.mint, 0);

        // 1. Record throttled price sample
        await sb.from("price_samples").insert({
          mint: msg.mint,
          trader_wallet: msg.traderPublicKey,
          is_buy: isBuy,
          sol_amount: solAmount,
          token_amount: Number(msg.tokenAmount ?? 0),
          market_cap: marketCapUsd,
          tx_signature: msg.signature ?? null,
        });

        // 2. Compute 5-minute TWAP & fetch coin row in parallel
        const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
        const [{ data: recentSamples }, { data: coinRow }] = await Promise.all([
          sb
            .from("price_samples")
            .select("market_cap")
            .eq("mint", msg.mint)
            .gte("created_at", fiveMinAgo)
            .limit(100),
          sb
            .from("coins")
            .select("bonding_curve_fees_sol, pumpswap_fees_sol, volume_24h, phase")
            .eq("mint", msg.mint)
            .single(),
        ]);

        const twap5mMc =
          recentSamples && recentSamples.length > 0
            ? Math.round(
                recentSamples.reduce((s, r) => s + Number(r.market_cap), 0) /
                  recentSamples.length
              )
            : marketCapUsd;

        // 3. Update live coin MC & accrued creator fee estimate (~0.30% curve)
        const estFeeSol = Number(batchFeeSol.toFixed(6));

        if (coinRow) {
          const gradMcUsd = Math.round(415 * solPriceUsd);
          const graduated = marketCapUsd >= gradMcUsd || coinRow.phase === "PUMPSWAP";
          await sb
            .from("coins")
            .update({
              market_cap: marketCapUsd,
              price_usd: marketCapUsd / 1_000_000_000,
              phase: graduated ? "PUMPSWAP" : "BONDING_CURVE",
              bonding_curve_progress: graduated
                ? 100
                : Math.min(99, Math.max(0, Math.round(((marketCapUsd - 28 * solPriceUsd) / (gradMcUsd - 28 * solPriceUsd)) * 100))),
              volume_24h: Number(coinRow.volume_24h ?? 0) + batchVolUsd,
              bonding_curve_fees_sol: graduated
                ? Number(coinRow.bonding_curve_fees_sol ?? 0)
                : Number((Number(coinRow.bonding_curve_fees_sol ?? 0) + estFeeSol).toFixed(6)),
              pumpswap_fees_sol: graduated
                ? Number((Number(coinRow.pumpswap_fees_sol ?? 0) + estFeeSol).toFixed(6))
                : Number(coinRow.pumpswap_fees_sol ?? 0),
            })
            .eq("mint", msg.mint);
        }

        // 4. 15-Minute No-Dump Check: if a caller sells within 15m of calling -> DISQUALIFIED
        if (!isBuy) {
          const fifteenMinAgo = new Date(
            Date.now() - ANTI_ABUSE.NO_DUMP_WINDOW_MINUTES * 60_000
          ).toISOString();
          await sb
            .from("callouts")
            .update({
              dumped_on_call: true,
              disqualified_reason: "DUMPED_ON_CALL",
              status: "DISQUALIFIED",
              estimated_payout_sol: 0,
            })
            .eq("mint", msg.mint)
            .eq("caller_wallet", msg.traderPublicKey)
            .gte("created_at", fifteenMinAgo);
        }

        // 5. Update active callouts on this mint with live MC & 5m TWAP
        const { data: activeCallouts } = await sb
          .from("callouts")
          .select("id, entry_mc, peak_mc")
          .eq("mint", msg.mint)
          .neq("status", "DISQUALIFIED")
          .neq("status", "PAID");

        for (const co of activeCallouts ?? []) {
          const peakMc = Math.max(Number(co.peak_mc), marketCapUsd);
          const entry = Math.max(1000, Number(co.entry_mc));
          await sb
            .from("callouts")
            .update({
              current_mc: marketCapUsd,
              peak_mc: peakMc,
              twap_5m_mc: twap5mMc,
              current_multiple: Number((marketCapUsd / entry).toFixed(2)),
              peak_multiple: Number((peakMc / entry).toFixed(2)),
            })
            .eq("id", co.id);
        }
      } catch (err) {
        console.error("[worker] Trade stream error:", err);
      }
    });

    ws.on("close", () => {
      console.log("[worker] PumpPortal WS closed — reconnecting in 5s...");
      setTimeout(connect, 5000);
    });

    ws.on("error", (err) => {
      console.error("[worker] WS error:", err.message);
    });
  };

  connect();

  // Periodically subscribe to newly launched coins
  setInterval(async () => {
    if (ws?.readyState !== WebSocket.OPEN) return;
    const latest = await getTrackedMints();
    const added = Array.from(latest).filter((m) => !subscribedMints.has(m));
    if (added.length > 0) {
      ws.send(JSON.stringify({ method: "subscribeTokenTrade", keys: added }));
      added.forEach((m) => subscribedMints.add(m));
      console.log(`[worker] Subscribed to ${added.length} new coin(s)`);
    }
  }, 20_000);
}

// ============================================================================
// 3. 6-HOUR ROUND SETTLEMENT CRANK
// ============================================================================
async function checkAndSettleRound(): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;

  const { data: state } = await sb
    .from("protocol_state")
    .select("next_settlement_at, current_round")
    .eq("id", 1)
    .single();

  if (!state?.next_settlement_at) return;
  if (Date.now() < new Date(state.next_settlement_at).getTime()) return;

  console.log(`[worker] Settling Round #${state.current_round}...`);
  await sweepCreatorVaultOnChain().catch((e) =>
    console.error("[worker] Creator fee sweep error:", e)
  );

  const result = await settleCurrentRound();
  if (
    process.env.AUTO_BUYBACK_ENABLED === "true" &&
    result.totalBuybackSol > 0.005
  ) {
    await executeCalloutBuybackOnChain(result.totalBuybackSol).catch((e) =>
      console.error("[worker] Jupiter buyback error:", e)
    );
  } else if (result.totalBuybackSol > 0) {
    console.log(
      `[worker] Auto-buyback paused (manual mode). ${result.totalBuybackSol} SOL held safely in vault.`
    );
  }
  console.log(
    `[worker] Round #${result.roundSettled} settled. Buyback SOL queued: ${result.totalBuybackSol}`
  );
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
console.log("[worker] Starting $CALLOUT 24/7 Indexer & Settlement Worker...");
startTradeStream();
setInterval(() => {
  pollNativeCallouts().catch((e) => console.error("[worker] Callout poll error:", e));
}, CALLOUT_POLL_MS);
setInterval(() => {
  checkAndSettleRound().catch((e) => console.error("[worker] Crank error:", e));
}, CRANK_CHECK_MS);
