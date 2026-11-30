import {
  ANTI_ABUSE,
  FEE_SPLIT,
  HIGH_MC_THRESHOLD_USD,
  MIN_QUALIFYING_MULTIPLE,
  WATERFALL_MIN_MULTIPLE,
} from "./constants";
import type { Coin, DisqualifyReason, NativeCallout } from "../types";

export type RoundPayoutMode =
  | "PRIMARY_5X"
  | "HIGH_MC_2X"
  | "WATERFALL_2X"
  | "BUYBACK_CALLOUT";

/**
 * Dynamic multiplier threshold:
 * - Coins >= $250K MC automatically drop to 2.0x so big PumpSwap runners stay incentivized.
 * - Coins < $250K MC target 5.0x primary (with 2.0x end-of-round waterfall if topped out).
 */
export function getRequiredMultipleForCoin(marketCapUsd: number): number {
  return marketCapUsd >= HIGH_MC_THRESHOLD_USD
    ? WATERFALL_MIN_MULTIPLE
    : MIN_QUALIFYING_MULTIPLE;
}

/**
 * Evaluates a native Pump.fun callout against:
 * 1. Anti-Abuse & Anti-Dump rules (No-Dump 15m, 5 calls/24h cap, >=10% hit-rate, >=$8K entry MC, >=25 unique buyers)
 * 2. 5-minute TWAP verification (anti-wick)
 * 3. Equality weighting: sqrt(PeakMultiple) * EarlyBonus * HitRateFactor (zero follower-count bias)
 */
export function evaluateCalloutQualification(
  callout: NativeCallout,
  coinMarketCapUsd?: number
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
  const effectiveMc = coinMarketCapUsd ?? callout.currentMc;
  const requiredMultiple = getRequiredMultipleForCoin(effectiveMc);

  const currentMultiple = Number((callout.currentMc / safeEntry).toFixed(2));
  const peakMultiple = Number((callout.peakMc / safeEntry).toFixed(2));
  const twapMultiple = callout.twap5mMc / safeEntry;

  const sustained5x = twapMultiple >= MIN_QUALIFYING_MULTIPLE;
  const sustained2x = twapMultiple >= WATERFALL_MIN_MULTIPLE;
  const sustainedPrimary = twapMultiple >= requiredMultiple;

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

  // --- Equality Weighting (Zero follower-count bias) ---
  // Uses sqrt(PeakMultiple) to compress whale/early gaps so all legit callers eat fairly
  const sqrtMultiple = Math.sqrt(Math.max(1, peakMultiple));
  const earlyBonus = Math.min(1.6, Math.max(1.0, 45_000 / safeEntry));
  const hitRateFactor =
    callout.callerHitRate >= 0.4
      ? 1.5
      : callout.callerHitRate >= 0.15
        ? 1.0
        : 0.5;

  const weightScore = Number(
    (sqrtMultiple * earlyBonus * hitRateFactor).toFixed(3)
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
 * - 10% -> Coin deployer
 * - 10% -> Platform treasury
 * - 80% -> Waterfall:
 *     1) Coins >= $250K MC: all verified 2x+ callers (HIGH_MC_2X)
 *     2) Coins < $250K MC: all verified 5x+ callers (PRIMARY_5X)
 *     3) If coin topped out with 0 5x callers: waterfalls to verified 2x+ callers (WATERFALL_2X)
 *     4) If 0 callers even hit 2x: sweeps 80% into $CALLOUT buyback & burn (BUYBACK_CALLOUT)
 * - Equality Cap: When >= 4 callers qualify, caps any single wallet at 25% of the caller pool
 *   and redistributes excess proportionally to the remaining callers.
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
  const requiredMultiple = getRequiredMultipleForCoin(coin.marketCap);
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

  const eligible = coinCallouts.filter(
    (c) =>
      c.status !== "PAID" &&
      c.status !== "DISQUALIFIED" &&
      !c.disqualifiedReason &&
      c.weightScore > 0
  );
  const isHighMc = coin.marketCap >= HIGH_MC_THRESHOLD_USD;

  let qualifying = isHighMc
    ? eligible.filter(
        (c) => c.twap5mMc / Math.max(c.entryMc, 1000) >= WATERFALL_MIN_MULTIPLE
      )
    : eligible.filter((c) => c.sustained5x);

  let payoutMode: RoundPayoutMode = isHighMc ? "HIGH_MC_2X" : "PRIMARY_5X";

  if (!isHighMc && qualifying.length === 0) {
    const waterfall2x = eligible.filter(
      (c) => c.twap5mMc / Math.max(c.entryMc, 1000) >= WATERFALL_MIN_MULTIPLE
    );
    if (waterfall2x.length > 0) {
      qualifying = waterfall2x;
      payoutMode = "WATERFALL_2X";
    }
  }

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

  // Compute shares with 25% per-wallet equality cap when >= 4 callers qualify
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
