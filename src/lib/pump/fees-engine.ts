import {
  ANTI_ABUSE,
  FEE_SPLIT,
  MIN_QUALIFYING_MULTIPLE,
  PAYOUT_TIER_BOOSTS,
} from "./constants";
import type { Coin, DisqualifyReason, NativeCallout } from "../types";

export type RoundPayoutMode =
  | "PRIMARY_5X"
  | "HIGH_MC_2X"
  | "WATERFALL_2X"
  | "BUYBACK_CALLOUT";

/**
 * Option A: 2x+ (5m TWAP) unlocks payouts on every coin.
 * Higher multiples earn tiered weight boosts:
 *   - 2.0x – 4.99x -> 1.0x weight
 *   - 5.0x – 9.99x -> 2.5x weight
 *   - 10.0x+       -> 4.0x weight
 */
export function getRequiredMultipleForCoin(_marketCapUsd?: number): number {
  return MIN_QUALIFYING_MULTIPLE;
}

export function getTierBoostForMultiple(peakMultiple: number): number {
  if (peakMultiple >= 10) return PAYOUT_TIER_BOOSTS.SNIPER_10X;
  if (peakMultiple >= 5) return PAYOUT_TIER_BOOSTS.BOOST_5X;
  if (peakMultiple >= 2) return PAYOUT_TIER_BOOSTS.BASE_2X;
  return 0;
}

/**
 * Evaluates a native Pump.fun callout against:
 * 1. Anti-Abuse & Anti-Dump rules (No-Dump 15m, 5 calls/24h cap, >=10% hit-rate, >=$8K entry MC, >=25 unique buyers)
 * 2. 5-minute TWAP verification (2.0x+ unlocks payout)
 * 3. Tiered Equality Weighting: TierBoost(1x / 2.5x / 4x) * EarlyBonus * HitRateFactor
 */
export function evaluateCalloutQualification(
  callout: NativeCallout,
  _coinMarketCapUsd?: number
): {
  sustained5x: boolean;
  sustained2x: boolean;
  sustainedPrimary: boolean;
  requiredMultiple: number;
  currentMultiple: number;
  peakMultiple: number;
  weightScore: number;
  disqualifiedReason: DisqualifyReason | null;
} {
  const safeEntry = Math.max(callout.entryMc, 1000);
  const requiredMultiple = MIN_QUALIFYING_MULTIPLE;

  const currentMultiple = Number((callout.currentMc / safeEntry).toFixed(2));
  const peakMultiple = Number((callout.peakMc / safeEntry).toFixed(2));
  const twapMultiple = callout.twap5mMc / safeEntry;

  const sustained5x = twapMultiple >= 5.0;
  const sustained2x = twapMultiple >= MIN_QUALIFYING_MULTIPLE;
  const sustainedPrimary = sustained2x;

  // --- Anti-Abuse & No-Dump Gates ---
  let disqualifiedReason: DisqualifyReason | null = null;
  if (callout.dumpedOnCall) {
    disqualifiedReason = "DUMPED_ON_CALL";
  } else if (
    callout.callsLast24h !== undefined &&
    callout.callsLast24h > ANTI_ABUSE.MAX_ELIGIBLE_CALLS_PER_24H
  ) {
    disqualifiedReason = "SHOTGUN_CAP";
  } else if (callout.callerHitRate < ANTI_ABUSE.MIN_HIT_RATE_FLOOR) {
    disqualifiedReason = "LOW_HIT_RATE";
  } else if (callout.entryMc < ANTI_ABUSE.MIN_ENTRY_MC_USD) {
    disqualifiedReason = "LOW_ENTRY_MC";
  } else if (
    callout.uniqueBuyersAfterCall !== undefined &&
    callout.uniqueBuyersAfterCall < ANTI_ABUSE.MIN_POST_CALL_UNIQUE_BUYERS
  ) {
    disqualifiedReason = "LOW_UNIQUE_BUYERS";
  }

  if (disqualifiedReason || !sustained2x) {
    return {
      sustained5x,
      sustained2x,
      sustainedPrimary,
      requiredMultiple,
      currentMultiple,
      peakMultiple,
      weightScore: 0,
      disqualifiedReason,
    };
  }

  // --- Option A Tiered Equality Weighting (Zero follower-count bias) ---
  const tierBoost = getTierBoostForMultiple(peakMultiple);
  const earlyBonus = Math.min(1.5, Math.max(1.0, 45_000 / safeEntry));
  const hitRateFactor =
    callout.callerHitRate >= 0.4
      ? 1.5
      : callout.callerHitRate >= 0.15
        ? 1.0
        : 0.5;

  const weightScore = Number(
    (tierBoost * earlyBonus * hitRateFactor).toFixed(3)
  );

  return {
    sustained5x,
    sustained2x,
    sustainedPrimary,
    requiredMultiple,
    currentMultiple,
    peakMultiple,
    weightScore,
    disqualifiedReason: null,
  };
}

/**
 * Splits a coin's accrued Pump.fun (bonding curve SOL) + PumpSwap (wSOL) creator fees:
 * - All verified 2x+ callers split the caller fee pool, weighted by tier boost
 *   (2x = 1x, 5x = 2.5x, 10x+ = 4x) with a 25% per-wallet equality cap when >= 4 qualify.
 * - If 0 callers hit 2x+, fees route to the $CALLOUT treasury / buyback sink.
 */
export function calculateRoundDistribution(
  coin: Coin,
  coinCallouts: NativeCallout[]
): {
  payoutMode: RoundPayoutMode;
  requiredMultiple: number;
  totalPoolSol: number;
  callerPoolSol: number;
  devShareSol: number;
  platformShareSol: number;
  buybackSol: number;
  payouts: Array<{ calloutId: string; callerWallet: string; solAmount: number }>;
} {
  const requiredMultiple = MIN_QUALIFYING_MULTIPLE;
  const totalPoolSol = Number(
    (coin.bondingCurveFeesSol + coin.pumpSwapFeesSol).toFixed(4)
  );
  const devShareSol = Number(((totalPoolSol * FEE_SPLIT.DEV_BPS) / 10_000).toFixed(4));
  const platformShareSol = Number(
    ((totalPoolSol * FEE_SPLIT.PLATFORM_BPS) / 10_000).toFixed(4)
  );
  const callerPoolSol = Number(
    (totalPoolSol - devShareSol - platformShareSol).toFixed(4)
  );

  const qualifying = coinCallouts.filter(
    (c) =>
      c.status !== "PAID" &&
      c.status !== "DISQUALIFIED" &&
      !c.disqualifiedReason &&
      c.weightScore > 0 &&
      c.twap5mMc / Math.max(c.entryMc, 1000) >= MIN_QUALIFYING_MULTIPLE
  );

  if (qualifying.length === 0) {
    return {
      payoutMode: "BUYBACK_CALLOUT",
      requiredMultiple,
      totalPoolSol,
      callerPoolSol: 0,
      devShareSol,
      platformShareSol,
      buybackSol: callerPoolSol,
      payouts: [],
    };
  }

  const has5x = qualifying.some((c) => c.sustained5x);
  const payoutMode: RoundPayoutMode = has5x ? "PRIMARY_5X" : "WATERFALL_2X";

  // 25% per-wallet equality cap when >= 4 callers qualify
  const applyCap = qualifying.length >= 4;
  const maxShare = callerPoolSol * ANTI_ABUSE.MAX_WALLET_SHARE_RATIO;

  const shares = new Map<string, number>();
  let remainingPool = callerPoolSol;
  let uncapped = [...qualifying];

  for (let iter = 0; iter < 5 && uncapped.length > 0; iter++) {
    const weightSum = uncapped.reduce((s, c) => s + c.weightScore, 0);
    if (weightSum <= 0) break;

    let hitCap = false;
    const nextUncapped: NativeCallout[] = [];

    for (const c of uncapped) {
      const raw = (c.weightScore / weightSum) * remainingPool;
      if (applyCap && raw > maxShare) {
        shares.set(c.id, maxShare);
        remainingPool -= maxShare;
        hitCap = true;
      } else {
        shares.set(c.id, raw);
        nextUncapped.push(c);
      }
    }

    if (!hitCap) break;
    uncapped = nextUncapped;
  }

  const payouts = qualifying.map((c) => ({
    calloutId: c.id,
    callerWallet: c.callerWallet,
    solAmount: Number((shares.get(c.id) ?? 0).toFixed(4)),
  }));

  return {
    payoutMode,
    requiredMultiple,
    totalPoolSol,
    callerPoolSol,
    devShareSol,
    platformShareSol,
    buybackSol: 0,
    payouts,
  };
}
