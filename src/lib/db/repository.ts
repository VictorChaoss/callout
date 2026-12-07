import { getSupabaseAdmin } from "./supabase";
import {
  addLaunchedCoin as addMemoryCoin,
  claimCallerRewards as claimMemoryRewards,
  getFlywheelStats as getMemoryFlywheel,
  getStore,
  runRoundSettlement as runMemorySettlement,
  simulateCoinPump as simulateMemoryPump,
} from "../store";
import {
  calculateRoundDistribution,
  evaluateCalloutQualification,
  type RoundPayoutMode,
} from "../pump/fees-engine";
import { PLATFORM_TOKEN, ROUND_DURATION_HOURS } from "../pump/constants";
import type {
  BuybackEvent,
  Coin,
  FlywheelStats,
  NativeCallout,
  TickerEvent,
} from "../types";

export interface CoinListItem extends Coin {
  calloutsCount: number;
  qualified5xCount: number;
  payoutMode: RoundPayoutMode;
  requiredMultiple: number;
  topMultiple: number;
}

// ============================================================================
// Row Mappers (Postgres snake_case -> App camelCase)
// ============================================================================

const COIN_LIGHT_COLUMNS =
  "mint, name, ticker, description, creator_wallet, vault_address, phase, bonding_curve_progress, market_cap, price_usd, volume_24h, holders, bonding_curve_fees_sol, pumpswap_fees_sol, lifetime_fees_paid_sol, round_number, round_ends_at, created_at, twitter, telegram, website";

function mapCoinRow(row: Record<string, unknown>): Coin {
  const mint = String(row.mint);
  const bcFees = Number(row.bonding_curve_fees_sol ?? 0);
  const psFees = Number(row.pumpswap_fees_sol ?? 0);
  const rawImage = row.image_url ? String(row.image_url) : "";
  const imageUrl =
    !rawImage || rawImage.startsWith("data:")
      ? `/api/metadata/${mint}/image`
      : rawImage;
  return {
    mint,
    name: String(row.name),
    ticker: String(row.ticker),
    description: String(row.description ?? ""),
    imageUrl,
    creatorWallet: String(row.creator_wallet),
    vaultAddress: String(row.vault_address),
    phase: (row.phase as Coin["phase"]) ?? "BONDING_CURVE",
    bondingCurveProgress: Number(row.bonding_curve_progress ?? 0),
    marketCap: Number(row.market_cap ?? 0),
    priceUsd: Number(row.price_usd ?? 0),
    volume24h: Number(row.volume_24h ?? 0),
    holders: Number(row.holders ?? 1),
    bondingCurveFeesSol: bcFees,
    pumpSwapFeesSol: psFees,
    totalFeePoolSol: Number((bcFees + psFees).toFixed(4)),
    lifetimeFeesPaidSol: Number(row.lifetime_fees_paid_sol ?? 0),
    roundNumber: Number(row.round_number ?? 1),
    roundEndsAt: String(row.round_ends_at),
    createdAt: String(row.created_at),
    twitter: row.twitter ? String(row.twitter) : undefined,
    telegram: row.telegram ? String(row.telegram) : undefined,
    website: row.website ? String(row.website) : undefined,
  };
}

function mapCalloutRow(
  row: Record<string, unknown>,
  coinMap: Map<string, Coin>
): NativeCallout {
  const mint = String(row.mint);
  const coin = coinMap.get(mint);
  return {
    id: String(row.id),
    pumpCalloutId: String(row.pump_callout_id),
    mint,
    coinTicker: coin?.ticker ?? "COIN",
    coinName: coin?.name ?? "Coin",
    coinImageUrl: coin?.imageUrl ?? "",
    callerWallet: String(row.caller_wallet),
    callerHandle: String(row.caller_handle || String(row.caller_wallet).slice(0, 6)),
    callerFollowers: Number(row.caller_followers ?? 0),
    callerHitRate: Number(row.caller_hit_rate ?? 0.25),
    callsLast24h: Number(row.calls_last_24h ?? 1),
    dumpedOnCall: Boolean(row.dumped_on_call),
    uniqueBuyersAfterCall: Number(row.unique_buyers_after_call ?? 0),
    disqualifiedReason: (row.disqualified_reason as NativeCallout["disqualifiedReason"]) ?? null,
    entryMc: Number(row.entry_mc ?? 0),
    currentMc: Number(row.current_mc ?? 0),
    peakMc: Number(row.peak_mc ?? 0),
    twap5mMc: Number(row.twap_5m_mc ?? 0),
    currentMultiple: Number(row.current_multiple ?? 1),
    peakMultiple: Number(row.peak_multiple ?? 1),
    sustained5x: Boolean(row.sustained_5x),
    status: (row.status as NativeCallout["status"]) ?? "TRACKING",
    weightScore: Number(row.weight_score ?? 0),
    estimatedPayoutSol: Number(row.estimated_payout_sol ?? 0),
    claimedSol: Number(row.claimed_sol ?? 0),
    claimed: Boolean(row.claimed),
    claimTx: row.claim_tx ? String(row.claim_tx) : undefined,
    thesis: String(row.thesis ?? ""),
    createdAt: String(row.created_at),
  };
}

// ============================================================================
// Repository API (Supabase when configured -> seamless local fallback otherwise)
// ============================================================================

export async function listCoins(): Promise<{
  coins: CoinListItem[];
  ticker: TickerEvent[];
  currentRound: number;
  storageMode: "supabase" | "demo";
}> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    const store = getStore();
    const coins: CoinListItem[] = store.coins.map((coin) => {
      const coinCallouts = store.callouts.filter((c) => c.mint === coin.mint);
      const dist = calculateRoundDistribution(coin, coinCallouts);
      const topMultiple = coinCallouts.reduce(
        (max, c) => Math.max(max, c.currentMultiple),
        0
      );
      return {
        ...coin,
        calloutsCount: coinCallouts.length,
        qualified5xCount: dist.payouts.length,
        payoutMode: dist.payoutMode,
        requiredMultiple: dist.requiredMultiple,
        topMultiple,
      };
    });
    return {
      coins,
      ticker: store.ticker,
      currentRound: store.currentRound,
      storageMode: "demo",
    };
  }

  const [{ data: coinRows }, { data: calloutRows }, { data: stateRow }] =
    await Promise.all([
      sb
        .from("coins")
        .select(COIN_LIGHT_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(100),
      sb.from("callouts").select("*").order("created_at", { ascending: false }).limit(500),
      sb.from("protocol_state").select("*").eq("id", 1).single(),
    ]);

  const coins = (coinRows ?? []).map(mapCoinRow);
  const coinMap = new Map(coins.map((c) => [c.mint, c]));
  const callouts = (calloutRows ?? []).map((r) => mapCalloutRow(r, coinMap));

  const enriched: CoinListItem[] = coins.map((coin) => {
    const coinCallouts = callouts.filter((c) => c.mint === coin.mint);
    const dist = calculateRoundDistribution(coin, coinCallouts);
    const topMultiple = coinCallouts.reduce(
      (max, c) => Math.max(max, c.currentMultiple),
      0
    );
    return {
      ...coin,
      calloutsCount: coinCallouts.length,
      qualified5xCount: dist.payouts.length,
      payoutMode: dist.payoutMode,
      requiredMultiple: dist.requiredMultiple,
      topMultiple,
    };
  });

  return {
    coins: enriched,
    ticker: [],
    currentRound: Number(stateRow?.current_round ?? 1),
    storageMode: "supabase",
  };
}

export async function getCoinDetail(mint: string): Promise<{
  coin: Coin;
  callouts: NativeCallout[];
  distribution: ReturnType<typeof calculateRoundDistribution>;
} | null> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    const store = getStore();
    const coin = store.coins.find((c) => c.mint === mint);
    if (!coin) return null;
    const callouts = store.callouts
      .filter((c) => c.mint === mint)
      .sort((a, b) => b.weightScore - a.weightScore || b.currentMultiple - a.currentMultiple);
    return {
      coin,
      callouts,
      distribution: calculateRoundDistribution(coin, callouts),
    };
  }

  const [{ data: coinRow }, { data: calloutRows }] = await Promise.all([
    sb.from("coins").select(COIN_LIGHT_COLUMNS).eq("mint", mint).single(),
    sb
      .from("callouts")
      .select("*")
      .eq("mint", mint)
      .order("weight_score", { ascending: false }),
  ]);
  if (!coinRow) return null;

  const coin = mapCoinRow(coinRow);
  const coinMap = new Map([[coin.mint, coin]]);
  const callouts = (calloutRows ?? []).map((r) => mapCalloutRow(r, coinMap));
  return {
    coin,
    callouts,
    distribution: calculateRoundDistribution(coin, callouts),
  };
}

export async function createCoinRecord(input: {
  mint?: string;
  name: string;
  ticker: string;
  description: string;
  imageUrl?: string;
  creatorWallet: string;
  vaultAddress?: string;
  quotePair?: "SOL" | "USDC" | "CUSTOM";
  quoteMint?: string;
  initialBuySol?: number;
  twitter?: string;
  telegram?: string;
  website?: string;
}): Promise<Coin> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return addMemoryCoin(input);
  }

  const { data: stateRow } = await sb
    .from("protocol_state")
    .select("current_round, next_settlement_at")
    .eq("id", 1)
    .single();

  const rand =
    Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10);
  const mint = input.mint?.trim() || `${rand.padEnd(36, "x").slice(0, 36)}call`;
  const initBuy = Math.max(0, Number(input.initialBuySol ?? 0));
  let solPriceUsd = 60;
  try {
    const pxRes = await fetch(
      "https://api.dexscreener.com/latest/dex/tokens/So11111111111111111111111111111111111111112",
      { signal: AbortSignal.timeout(1500) }
    );
    if (pxRes.ok) {
      const pxJson = (await pxRes.json()) as {
        pairs?: Array<{ priceUsd?: string; quoteToken?: { symbol?: string } }>;
      };
      const pair = pxJson.pairs?.find(
        (p) => p.priceUsd && (p.quoteToken?.symbol === "USDC" || p.quoteToken?.symbol === "USDT")
      );
      const px = Number(pair?.priceUsd ?? 0);
      if (px > 10 && px < 10_000) solPriceUsd = px;
    }
  } catch {
    // use fallback
  }
  const initialMc = Math.round((27.96 + initBuy * 2) * solPriceUsd);
  const roundEndsAt =
    stateRow?.next_settlement_at ??
    new Date(Date.now() + ROUND_DURATION_HOURS * 3_600_000).toISOString();

  const payload = {
    mint,
    name: input.name.trim(),
    ticker: input.ticker.trim().toUpperCase().replace(/^\$/, ""),
    description: input.description.trim(),
    image_url: input.imageUrl?.trim() || "",
    creator_wallet: input.creatorWallet,
    vault_address: input.vaultAddress || `Vault${mint.slice(0, 32)}`,
    quote_pair: input.quotePair ?? "SOL",
    quote_mint: input.quoteMint ?? null,
    phase: "BONDING_CURVE",
    bonding_curve_progress: Math.min(95, Math.round(8 + initBuy * 4)),
    market_cap: initialMc,
    price_usd: initialMc / 1_000_000_000,
    volume_24h: Math.round(initBuy * 180),
    holders: 1,
    bonding_curve_fees_sol: Number((initBuy * 0.003).toFixed(6)),
    pumpswap_fees_sol: 0,
    round_number: Number(stateRow?.current_round ?? 1),
    round_ends_at: roundEndsAt,
    twitter: input.twitter ?? null,
    telegram: input.telegram ?? null,
    website: input.website ?? null,
  };

  const { data, error } = await sb
    .from("coins")
    .insert(payload)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to insert coin into Supabase");
  }
  return mapCoinRow(data);
}

export async function listAllCallouts(): Promise<NativeCallout[]> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return [...getStore().callouts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const [{ data: coinRows }, { data: calloutRows }] = await Promise.all([
    sb.from("coins").select(COIN_LIGHT_COLUMNS),
    sb.from("callouts").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  const coinMap = new Map((coinRows ?? []).map((r) => [String(r.mint), mapCoinRow(r)]));
  return (calloutRows ?? []).map((r) => mapCalloutRow(r, coinMap));
}

export async function getWalletClaims(wallet: string): Promise<{
  wallet: string;
  claimableSol: number;
  claimedSol: number;
  callouts: NativeCallout[];
}> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    const store = getStore();
    const walletCallouts = store.callouts.filter((c) => c.callerWallet === wallet);
    const claimableSol = Number(
      walletCallouts
        .filter((c) => !c.claimed && c.estimatedPayoutSol > 0)
        .reduce((sum, c) => sum + c.estimatedPayoutSol, 0)
        .toFixed(4)
    );
    const claimedSol = Number(
      walletCallouts
        .filter((c) => c.claimed)
        .reduce((sum, c) => sum + c.claimedSol, 0)
        .toFixed(4)
    );
    return { wallet, claimableSol, claimedSol, callouts: walletCallouts };
  }

  const [{ data: coinRows }, { data: calloutRows }] = await Promise.all([
    sb.from("coins").select("*"),
    sb
      .from("callouts")
      .select("*")
      .eq("caller_wallet", wallet)
      .order("created_at", { ascending: false }),
  ]);
  const coinMap = new Map((coinRows ?? []).map((r) => [String(r.mint), mapCoinRow(r)]));
  const callouts = (calloutRows ?? []).map((r) => mapCalloutRow(r, coinMap));

  const claimableSol = Number(
    callouts
      .filter((c) => !c.claimed && c.estimatedPayoutSol > 0 && c.status !== "DISQUALIFIED")
      .reduce((sum, c) => sum + c.estimatedPayoutSol, 0)
      .toFixed(4)
  );
  const claimedSol = Number(
    callouts
      .filter((c) => c.claimed)
      .reduce((sum, c) => sum + c.claimedSol, 0)
      .toFixed(4)
  );

  return { wallet, claimableSol, claimedSol, callouts };
}

export async function markRewardsClaimed(
  wallet: string,
  calloutId?: string,
  onChainTxSignature?: string
): Promise<{ claimedTotalSol: number; claimedIds: string[]; txSignature: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return claimMemoryRewards(wallet, calloutId);
  }

  const { callouts } = await getWalletClaims(wallet);
  const targets = callouts.filter(
    (c) =>
      !c.claimed &&
      c.status !== "DISQUALIFIED" &&
      c.estimatedPayoutSol > 0 &&
      (!calloutId || c.id === calloutId)
  );

  const txSignature =
    onChainTxSignature ||
    `5Claim${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;

  let claimedTotalSol = 0;
  const claimedIds: string[] = [];

  for (const c of targets) {
    const amt = c.estimatedPayoutSol;
    claimedTotalSol += amt;
    claimedIds.push(c.id);
    await sb
      .from("callouts")
      .update({
        claimed: true,
        claimed_sol: amt,
        status: "PAID",
        claim_tx: txSignature,
      })
      .eq("id", c.id);
  }

  if (claimedTotalSol > 0) {
    const { data: state } = await sb
      .from("protocol_state")
      .select("total_sol_paid_to_callers")
      .eq("id", 1)
      .single();
    await sb
      .from("protocol_state")
      .update({
        total_sol_paid_to_callers: Number(
          (Number(state?.total_sol_paid_to_callers ?? 0) + claimedTotalSol).toFixed(6)
        ),
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
  }

  return {
    claimedTotalSol: Number(claimedTotalSol.toFixed(4)),
    claimedIds,
    txSignature,
  };
}

export async function getFlywheelData(): Promise<FlywheelStats> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return getMemoryFlywheel();
  }

  const [{ data: stateRow }, { data: buybackRows }, { count: qualifiedCount }] =
    await Promise.all([
      sb.from("protocol_state").select("*").eq("id", 1).single(),
      sb.from("buybacks").select("*").order("created_at", { ascending: false }).limit(25),
      sb
        .from("callouts")
        .select("*", { count: "exact", head: true })
        .gt("estimated_payout_sol", 0)
        .neq("status", "DISQUALIFIED"),
    ]);

  const recentBuybacks: BuybackEvent[] = (buybackRows ?? []).map((r) => ({
    id: String(r.id),
    roundNumber: Number(r.round_number),
    sourceMint: String(r.source_mint),
    sourceTicker: String(r.source_ticker),
    solSwept: Number(r.sol_swept),
    callTokensBought: Number(r.callout_tokens_bought),
    burned: Boolean(r.burned),
    txSignature: String(r.tx_signature),
    timestamp: String(r.created_at),
    reason: (r.reason as BuybackEvent["reason"]) ?? "NO_5X_CALLOUTS",
  }));

  const totalSwept = Number(stateRow?.total_sol_swept_to_buyback ?? 0);

  return {
    platformTokenTicker: PLATFORM_TOKEN.TICKER,
    platformTokenMint: PLATFORM_TOKEN.MINT,
    platformTokenMc: 1_840_000 + Math.round(totalSwept * 420),
    totalSolSweptToBuyback: totalSwept,
    totalCallBurned: Number(stateRow?.total_callout_burned ?? 0),
    totalSolPaidToCallers: Number(stateRow?.total_sol_paid_to_callers ?? 0),
    totalQualified5xCalls: qualifiedCount ?? 0,
    currentRound: Number(stateRow?.current_round ?? 1),
    nextSettlementAt:
      stateRow?.next_settlement_at ??
      new Date(Date.now() + ROUND_DURATION_HOURS * 3_600_000).toISOString(),
    recentBuybacks,
  };
}

export async function settleCurrentRound(): Promise<{
  roundSettled: number;
  buybacksExecuted: BuybackEvent[];
  totalBuybackSol: number;
}> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return runMemorySettlement();
  }

  const [{ data: stateRow }, { data: coinRows }, { data: calloutRows }] =
    await Promise.all([
      sb.from("protocol_state").select("*").eq("id", 1).single(),
      sb.from("coins").select("*"),
      sb.from("callouts").select("*"),
    ]);

  const settledRound = Number(stateRow?.current_round ?? 1);
  const coins = (coinRows ?? []).map(mapCoinRow);
  const coinMap = new Map(coins.map((c) => [c.mint, c]));
  const callouts = (calloutRows ?? []).map((r) => mapCalloutRow(r, coinMap));

  const buybacksExecuted: BuybackEvent[] = [];
  let totalBuybackSol = 0;
  let totalCallBurnedDelta = 0;
  const nextEndsAt = new Date(
    Date.now() + ROUND_DURATION_HOURS * 3_600_000
  ).toISOString();

  for (const coin of coins) {
    const coinCallouts = callouts.filter((c) => c.mint === coin.mint);
    // Re-evaluate every callout against live coin MC + anti-abuse rules
    for (const c of coinCallouts) {
      const ev = evaluateCalloutQualification(c, coin.marketCap);
      c.weightScore = ev.weightScore;
      c.sustained5x = ev.sustained5x;
      c.disqualifiedReason = ev.disqualifiedReason;
    }

    const dist = calculateRoundDistribution(coin, coinCallouts);
    const payoutMap = new Map(dist.payouts.map((p) => [p.calloutId, p.solAmount]));

    for (const c of coinCallouts) {
      if (c.status !== "PAID") {
        await sb
          .from("callouts")
          .update({
            weight_score: c.weightScore,
            sustained_5x: c.sustained5x,
            disqualified_reason: c.disqualifiedReason ?? null,
            status: c.disqualifiedReason
              ? "DISQUALIFIED"
              : (payoutMap.get(c.id) ?? 0) > 0
                ? "QUALIFIED_5X"
                : "TRACKING",
            estimated_payout_sol: payoutMap.get(c.id) ?? 0,
          })
          .eq("id", c.id);
      }
    }

    if (dist.buybackSol > 0) {
      const callBought = Math.round(dist.buybackSol * 323_000);
      const evt: BuybackEvent = {
        id: `bb-${Date.now()}-${coin.ticker}`,
        roundNumber: settledRound,
        sourceMint: coin.mint,
        sourceTicker: coin.ticker,
        solSwept: dist.buybackSol,
        callTokensBought: callBought,
        burned: true,
        txSignature: `5Buyback${Math.random().toString(36).slice(2, 12)}`,
        timestamp: new Date().toISOString(),
        reason: "NO_5X_CALLOUTS",
      };
      buybacksExecuted.push(evt);
      totalBuybackSol += dist.buybackSol;
      totalCallBurnedDelta += callBought;

      await sb.from("buybacks").insert({
        id: evt.id,
        round_number: evt.roundNumber,
        source_mint: evt.sourceMint,
        source_ticker: evt.sourceTicker,
        sol_swept: evt.solSwept,
        callout_tokens_bought: evt.callTokensBought,
        burned: true,
        tx_signature: evt.txSignature,
        reason: evt.reason,
      });

      await sb
        .from("coins")
        .update({
          bonding_curve_fees_sol: 0,
          pumpswap_fees_sol: 0,
          round_number: settledRound + 1,
          round_ends_at: nextEndsAt,
        })
        .eq("mint", coin.mint);
    } else {
      await sb
        .from("coins")
        .update({
          round_number: settledRound + 1,
          round_ends_at: nextEndsAt,
        })
        .eq("mint", coin.mint);
    }
  }

  await sb
    .from("protocol_state")
    .update({
      current_round: settledRound + 1,
      total_sol_swept_to_buyback: Number(
        (Number(stateRow?.total_sol_swept_to_buyback ?? 0) + totalBuybackSol).toFixed(6)
      ),
      total_callout_burned:
        Number(stateRow?.total_callout_burned ?? 0) + totalCallBurnedDelta,
      next_settlement_at: nextEndsAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  return {
    roundSettled: settledRound,
    buybacksExecuted,
    totalBuybackSol: Number(totalBuybackSol.toFixed(4)),
  };
}

export async function simulatePump(mint: string, multiplier: number) {
  const sb = getSupabaseAdmin();
  if (!sb) {
    simulateMemoryPump(mint, multiplier);
    return getCoinDetail(mint);
  }
  const detail = await getCoinDetail(mint);
  if (!detail) return null;
  const newMc = Math.round(detail.coin.marketCap * multiplier);
  await sb
    .from("coins")
    .update({
      market_cap: newMc,
      price_usd: newMc / 1_000_000_000,
    })
    .eq("mint", mint);
  return getCoinDetail(mint);
}
