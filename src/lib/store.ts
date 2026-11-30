import {
  DEMO_CALLER_HANDLE,
  DEMO_CALLER_WALLET,
  PLATFORM_TOKEN,
  ROUND_DURATION_HOURS,
} from "./pump/constants";
import {
  calculateRoundDistribution,
  evaluateCalloutQualification,
} from "./pump/fees-engine";
import type {
  BuybackEvent,
  Coin,
  FlywheelStats,
  NativeCallout,
  TickerEvent,
} from "./types";

interface AppStoreState {
  coins: Coin[];
  callouts: NativeCallout[];
  buybacks: BuybackEvent[];
  ticker: TickerEvent[];
  currentRound: number;
  totalSolSweptToBuyback: number;
  totalCallBurned: number;
  totalSolPaidToCallers: number;
}

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

function createInitialState(): AppStoreState {
  const roundEndsAt = hoursFromNow(2.4);

  const coins: Coin[] = [
    {
      mint: "9xKp4vR8mN2qT7wZ5jH1yB6fD3eU8aS4gP2nWcall",
      name: "Trench Signal",
      ticker: "SIGNAL",
      description:
        "First coin launched with native pump.fun callout bounties. Call it on pump.fun, hit 5x, farm 80% of dev fees.",
      imageUrl: "https://api.dicebear.com/9.x/bottts-neutral/svg?seed=SIGNAL&backgroundColor=1b1d28",
      creatorWallet: "4kP2mN8vR5qT1wZ9jH6yB3fD7eU2aS8gL4nK9xM1",
      vaultAddress: "Vault9xKp4vR8mN2qT7wZ5jH1yB6fD3eU8aS4gP2n",
      phase: "PUMPSWAP",
      bondingCurveProgress: 100,
      marketCap: 482_000,
      priceUsd: 0.000482,
      volume24h: 1_940_000,
      holders: 1842,
      bondingCurveFeesSol: 4.12,
      pumpSwapFeesSol: 14.68,
      totalFeePoolSol: 18.8,
      lifetimeFeesPaidSol: 42.6,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(260),
      twitter: "https://x.com",
      telegram: "https://t.me",
    },
    {
      mint: "5mQr8tL3pW9nK2vB6xZ4jF1hG7cD8eY2uA5sPcall",
      name: "Green Candle Cat",
      ticker: "GCAT",
      description:
        "Only green candles allowed. 80% of PumpSwap & bonding curve creator fees straight to 5x+ pump.fun callers.",
      imageUrl: "https://api.dicebear.com/9.x/thumbs/svg?seed=GCAT&backgroundColor=1b1d28",
      creatorWallet: "8vR5qT1wZ9jH6yB3fD7eU2aS8gL4nK9xM14kP2mN",
      vaultAddress: "Vault5mQr8tL3pW9nK2vB6xZ4jF1hG7cD8eY2uA5s",
      phase: "PUMPSWAP",
      bondingCurveProgress: 100,
      marketCap: 215_000,
      priceUsd: 0.000215,
      volume24h: 810_000,
      holders: 924,
      bondingCurveFeesSol: 3.45,
      pumpSwapFeesSol: 7.95,
      totalFeePoolSol: 11.4,
      lifetimeFeesPaidSol: 19.2,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(145),
      twitter: "https://x.com",
    },
    {
      mint: "3fHy7kM2wP8nR4vC9xL6jT1bG5dE3eS8uQ2aNcall",
      name: "Wick Hunter",
      ticker: "WICK",
      description:
        "Anti-wick 5m TWAP verified runner. Currently 78% bonded on Pump.fun with 6.2 SOL sitting in the caller vault.",
      imageUrl: "https://api.dicebear.com/9.x/shapes/svg?seed=WICK&backgroundColor=1b1d28",
      creatorWallet: "2wP8nR4vC9xL6jT1bG5dE3eS8uQ2aN3fHy7kM9pQ",
      vaultAddress: "Vault3fHy7kM2wP8nR4vC9xL6jT1bG5dE3eS8uQ2a",
      phase: "BONDING_CURVE",
      bondingCurveProgress: 78,
      marketCap: 54_800,
      priceUsd: 0.0000548,
      volume24h: 295_000,
      holders: 412,
      bondingCurveFeesSol: 6.24,
      pumpSwapFeesSol: 0,
      totalFeePoolSol: 6.24,
      lifetimeFeesPaidSol: 0,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(42),
    },
    {
      mint: "7zBn4pK9mV2qW6rT8xJ3hL1fD5cE9uA4sG7nMcall",
      name: "No Rugs Only Calls",
      ticker: "NROC",
      description:
        "Zero upfront KOL pay. Call it on pump.fun, send it 5x, take the dev fees.",
      imageUrl: "https://api.dicebear.com/9.x/identicon/svg?seed=NROC&backgroundColor=1b1d28",
      creatorWallet: "9mV2qW6rT8xJ3hL1fD5cE9uA4sG7nM7zBn4pK2rT",
      vaultAddress: "Vault7zBn4pK9mV2qW6rT8xJ3hL1fD5cE9uA4sG7n",
      phase: "BONDING_CURVE",
      bondingCurveProgress: 52,
      marketCap: 31_200,
      priceUsd: 0.0000312,
      volume24h: 142_000,
      holders: 218,
      bondingCurveFeesSol: 3.18,
      pumpSwapFeesSol: 0,
      totalFeePoolSol: 3.18,
      lifetimeFeesPaidSol: 0,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(26),
    },
    {
      mint: "2dCp8kR4nW7qM3vB9xZ5jF2hG6tE1uA8sL4nPcall",
      name: "Pump Flywheel",
      ticker: "WHEEL",
      description:
        "If nobody hits a 5x call on this chart by round end, 80% of fees auto-buy & burn $CALLOUT.",
      imageUrl: "https://api.dicebear.com/9.x/rings/svg?seed=WHEEL&backgroundColor=1b1d28",
      creatorWallet: "4nW7qM3vB9xZ5jF2hG6tE1uA8sL4nP2dCp8kR6vB",
      vaultAddress: "Vault2dCp8kR4nW7qM3vB9xZ5jF2hG6tE1uA8sL4n",
      phase: "BONDING_CURVE",
      bondingCurveProgress: 34,
      marketCap: 18_600,
      priceUsd: 0.0000186,
      volume24h: 88_000,
      holders: 139,
      bondingCurveFeesSol: 2.05,
      pumpSwapFeesSol: 0,
      totalFeePoolSol: 2.05,
      lifetimeFeesPaidSol: 0,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(14),
    },
    {
      mint: "8gTr2mN6pK4wQ9vC3xL7jB1hF5dE2uS8aM6nZcall",
      name: "Degen Terminal",
      ticker: "TERM",
      description:
        "Built for Axiom, Photon, and Pump.fun native callers. Fresh launch—first 5x caller takes the whole pool.",
      imageUrl: "https://api.dicebear.com/9.x/pixel-art/svg?seed=TERM&backgroundColor=1b1d28",
      creatorWallet: "6pK4wQ9vC3xL7jB1hF5dE2uS8aM6nZ8gTr2mN3xL",
      vaultAddress: "Vault8gTr2mN6pK4wQ9vC3xL7jB1hF5dE2uS8aM6n",
      phase: "BONDING_CURVE",
      bondingCurveProgress: 19,
      marketCap: 11_400,
      priceUsd: 0.0000114,
      volume24h: 44_000,
      holders: 84,
      bondingCurveFeesSol: 1.12,
      pumpSwapFeesSol: 0,
      totalFeePoolSol: 1.12,
      lifetimeFeesPaidSol: 0,
      roundNumber: 14,
      roundEndsAt,
      createdAt: minutesAgo(7),
    },
  ];

  const rawCallouts: NativeCallout[] = [
    {
      id: "call-101",
      pumpCalloutId: "pf_co_992817",
      mint: coins[0].mint,
      coinTicker: coins[0].ticker,
      coinName: coins[0].name,
      coinImageUrl: coins[0].imageUrl,
      callerWallet: DEMO_CALLER_WALLET,
      callerHandle: DEMO_CALLER_HANDLE,
      callerFollowers: 14_200,
      callerHitRate: 0.68,
      entryMc: 24_000,
      currentMc: 482_000,
      peakMc: 540_000,
      twap5mMc: 470_000,
      currentMultiple: 20.08,
      peakMultiple: 22.5,
      sustained5x: true,
      status: "QUALIFIED_5X",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Dev fees go to callers on this pad, chart holding 24k floor cleanly. Sending.",
      createdAt: minutesAgo(235),
    },
    {
      id: "call-102",
      pumpCalloutId: "pf_co_992844",
      mint: coins[0].mint,
      coinTicker: coins[0].ticker,
      coinName: coins[0].name,
      coinImageUrl: coins[0].imageUrl,
      callerWallet: "Ax9mK2vP8nR4qT7wZ5jH1yB6fD3eU8aS4gP2nW8k",
      callerHandle: "@sol_sniper",
      callerFollowers: 8_900,
      callerHitRate: 0.54,
      entryMc: 62_000,
      currentMc: 482_000,
      peakMc: 540_000,
      twap5mMc: 470_000,
      currentMultiple: 7.77,
      peakMultiple: 8.71,
      sustained5x: true,
      status: "QUALIFIED_5X",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Graduating to PumpSwap rn, volume insane.",
      createdAt: minutesAgo(190),
    },
    {
      id: "call-102b",
      pumpCalloutId: "pf_co_992861",
      mint: coins[0].mint,
      coinTicker: coins[0].ticker,
      coinName: coins[0].name,
      coinImageUrl: coins[0].imageUrl,
      callerWallet: "Jeet9xK2vR8pN4mW7qT5zJ1yH6bF3dE8uA4sG11x",
      callerHandle: "@jeet_kol",
      callerFollowers: 91_000,
      callerHitRate: 0.31,
      callsLast24h: 2,
      dumpedOnCall: true,
      entryMc: 34_000,
      currentMc: 482_000,
      peakMc: 540_000,
      twap5mMc: 470_000,
      currentMultiple: 14.18,
      peakMultiple: 15.88,
      sustained5x: true,
      status: "DISQUALIFIED",
      disqualifiedReason: "DUMPED_ON_CALL",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Aped 4% supply, sending to 500k (sold 88% 4m after call).",
      createdAt: minutesAgo(210),
    },
    {
      id: "call-103",
      pumpCalloutId: "pf_co_993012",
      mint: coins[1].mint,
      coinTicker: coins[1].ticker,
      coinName: coins[1].name,
      coinImageUrl: coins[1].imageUrl,
      callerWallet: DEMO_CALLER_WALLET,
      callerHandle: DEMO_CALLER_HANDLE,
      callerFollowers: 14_200,
      callerHitRate: 0.68,
      entryMc: 28_500,
      currentMc: 215_000,
      peakMc: 248_000,
      twap5mMc: 210_000,
      currentMultiple: 7.54,
      peakMultiple: 8.7,
      sustained5x: true,
      status: "QUALIFIED_5X",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "GCAT narrative + ...call suffix = free caller flywheel.",
      createdAt: minutesAgo(120),
    },
    {
      id: "call-104",
      pumpCalloutId: "pf_co_993105",
      mint: coins[1].mint,
      coinTicker: coins[1].ticker,
      coinName: coins[1].name,
      coinImageUrl: coins[1].imageUrl,
      callerWallet: "Bp4nW7qM3vR9xZ5jF2hG6tE1uA8sL4nP2dCp8kR2",
      callerHandle: "@axiom_whale",
      callerFollowers: 22_400,
      callerHitRate: 0.61,
      entryMc: 39_000,
      currentMc: 215_000,
      peakMc: 248_000,
      twap5mMc: 210_000,
      currentMultiple: 5.51,
      peakMultiple: 6.36,
      sustained5x: true,
      status: "QUALIFIED_5X",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Clean breakout above 39k, 5x locked in.",
      createdAt: minutesAgo(98),
    },
    {
      id: "call-105",
      pumpCalloutId: "pf_co_993290",
      mint: coins[2].mint,
      coinTicker: coins[2].ticker,
      coinName: coins[2].name,
      coinImageUrl: coins[2].imageUrl,
      callerWallet: "Cx7zBn4pK9mV2qW6rT8xJ3hL1fD5cE9uA4sG7nM4",
      callerHandle: "@pump_scout",
      callerFollowers: 5_100,
      callerHitRate: 0.49,
      entryMc: 9_800,
      currentMc: 54_800,
      peakMc: 58_400,
      twap5mMc: 53_500,
      currentMultiple: 5.59,
      peakMultiple: 5.96,
      sustained5x: true,
      status: "QUALIFIED_5X",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Caught WICK under 10k MC. Bonding curve almost full.",
      createdAt: minutesAgo(36),
    },
    {
      id: "call-106",
      pumpCalloutId: "pf_co_993355",
      mint: coins[3].mint,
      coinTicker: coins[3].ticker,
      coinName: coins[3].name,
      coinImageUrl: coins[3].imageUrl,
      callerWallet: DEMO_CALLER_WALLET,
      callerHandle: DEMO_CALLER_HANDLE,
      callerFollowers: 14_200,
      callerHitRate: 0.68,
      entryMc: 8_400,
      currentMc: 31_200,
      peakMc: 34_100,
      twap5mMc: 30_800,
      currentMultiple: 3.71,
      peakMultiple: 4.06,
      sustained5x: false,
      status: "TRACKING",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Needs 42k MC to unlock 5x bounty — almost there.",
      createdAt: minutesAgo(21),
    },
    {
      id: "call-107",
      pumpCalloutId: "pf_co_993412",
      mint: coins[4].mint,
      coinTicker: coins[4].ticker,
      coinName: coins[4].name,
      coinImageUrl: coins[4].imageUrl,
      callerWallet: "Dq2wP8nR4vC9xL6jT1bG5dE3eS8uQ2aN3fHy7kM1",
      callerHandle: "@degen_alpha",
      callerFollowers: 3_400,
      callerHitRate: 0.42,
      entryMc: 12_000,
      currentMc: 18_600,
      peakMc: 21_000,
      twap5mMc: 18_200,
      currentMultiple: 1.55,
      peakMultiple: 1.75,
      sustained5x: false,
      status: "TRACKING",
      weightScore: 0,
      estimatedPayoutSol: 0,
      claimedSol: 0,
      claimed: false,
      thesis: "Early bid on WHEEL, needs 60k for 5x.",
      createdAt: minutesAgo(11),
    },
  ];

  const buybacks: BuybackEvent[] = [
    {
      id: "bb-1",
      roundNumber: 13,
      sourceMint: "4aLp9xK2vR8pN4mW7qT5zJ1yH6bF3dE8uA4sGcall",
      sourceTicker: "RUGME",
      solSwept: 3.84,
      callTokensBought: 1_240_500,
      burned: true,
      txSignature: "5xKp9mN2vR8qT7wZ4jH1yB6fD3eU8aS4gP2nW9kL1mQ",
      timestamp: minutesAgo(180),
      reason: "NO_5X_CALLOUTS",
    },
    {
      id: "bb-2",
      roundNumber: 13,
      sourceMint: "6bMq3tL8pW2nK9vB4xZ7jF1hG5cD2eY8uA3sPcall",
      sourceTicker: "CHOP",
      solSwept: 2.16,
      callTokensBought: 698_200,
      burned: true,
      txSignature: "3nW7qM2vB9xZ5jF1hG6tE4uA8sL2nP4dCp8kR9vB7xQ",
      timestamp: minutesAgo(182),
      reason: "NO_5X_CALLOUTS",
    },
    {
      id: "bb-3",
      roundNumber: 12,
      sourceMint: "1cNr7kM4wP9nR2vC6xL3jT8bG1dE5eS2uQ7aNcall",
      sourceTicker: "FADE",
      solSwept: 5.42,
      callTokensBought: 1_890_000,
      burned: true,
      txSignature: "8gTr2mN6pK4wQ9vC3xL7jB1hF5dE2uS8aM6nZ4kP1yR",
      timestamp: minutesAgo(540),
      reason: "NO_5X_CALLOUTS",
    },
  ];

  const ticker: TickerEvent[] = [
    {
      id: "tk-1",
      type: "QUALIFIED_5X",
      walletShort: "7xK9...9kL3",
      action: "hit 20.1x on",
      ticker: "SIGNAL",
      amountLabel: "~9.8 SOL est.",
      mint: coins[0].mint,
      timestamp: minutesAgo(2),
    },
    {
      id: "tk-2",
      type: "BUYBACK",
      walletShort: "Vault",
      action: "swept 3.84 SOL (<5x) → bought & burned",
      ticker: "CALL",
      amountLabel: "1.24M $CALLOUT",
      timestamp: minutesAgo(6),
    },
    {
      id: "tk-3",
      type: "CALLOUT",
      walletShort: "Cx7z...7nM4",
      action: "called on pump.fun",
      ticker: "WICK",
      amountLabel: "5.6x ✅",
      mint: coins[2].mint,
      timestamp: minutesAgo(10),
    },
    {
      id: "tk-4",
      type: "LAUNCH",
      walletShort: "6pK4...mN3x",
      action: "launched",
      ticker: "TERM",
      amountLabel: "80% caller pool",
      mint: coins[5].mint,
      timestamp: minutesAgo(14),
    },
  ];

  const state: AppStoreState = {
    coins,
    callouts: rawCallouts,
    buybacks,
    ticker,
    currentRound: 14,
    totalSolSweptToBuyback: 48.62,
    totalCallBurned: 16_420_000,
    totalSolPaidToCallers: 142.85,
  };

  recalculateAllPayouts(state);
  return state;
}

function recalculateAllPayouts(state: AppStoreState): void {
  const coinMap = new Map(state.coins.map((c) => [c.mint, c]));

  // 1. Evaluate anti-abuse, 5m TWAP qualification & equality weights
  for (const callout of state.callouts) {
    const coin = coinMap.get(callout.mint);
    const evalRes = evaluateCalloutQualification(callout, coin?.marketCap);
    callout.currentMultiple = evalRes.currentMultiple;
    callout.peakMultiple = evalRes.peakMultiple;
    callout.sustained5x = evalRes.sustained5x;
    callout.weightScore = evalRes.weightScore;
    callout.disqualifiedReason = evalRes.disqualifiedReason;

    if (callout.status !== "PAID") {
      if (evalRes.disqualifiedReason) {
        callout.status = "DISQUALIFIED";
        callout.estimatedPayoutSol = 0;
      } else {
        callout.status = evalRes.sustainedPrimary ? "QUALIFIED_5X" : "TRACKING";
      }
    }
  }

  // 2. Compute estimated SOL payouts per coin from 80% of live creator fees (including 2x waterfall)
  for (const coin of state.coins) {
    coin.totalFeePoolSol = Number(
      (coin.bondingCurveFeesSol + coin.pumpSwapFeesSol).toFixed(4)
    );
    const coinCallouts = state.callouts.filter((c) => c.mint === coin.mint);
    const dist = calculateRoundDistribution(coin, coinCallouts);
    const payoutMap = new Map(dist.payouts.map((p) => [p.calloutId, p.solAmount]));

    for (const c of coinCallouts) {
      if (c.status !== "PAID") {
        c.estimatedPayoutSol = payoutMap.get(c.id) ?? 0;
        if (c.estimatedPayoutSol > 0) {
          c.status = "QUALIFIED_5X";
        }
      }
    }
  }
}

const globalForStore = globalThis as unknown as {
  __CALLOUT_STORE__?: AppStoreState;
};

export function getStore(): AppStoreState {
  if (!globalForStore.__CALLOUT_STORE__) {
    globalForStore.__CALLOUT_STORE__ = createInitialState();
  }
  return globalForStore.__CALLOUT_STORE__;
}

export function addLaunchedCoin(input: {
  name: string;
  ticker: string;
  description: string;
  imageUrl?: string;
  creatorWallet: string;
  initialBuySol?: number;
  twitter?: string;
  telegram?: string;
  website?: string;
}): Coin {
  const store = getStore();
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  const mint = `${rand.padEnd(36, "x").slice(0, 36)}call`;
  const initBuy = Math.max(0, Number(input.initialBuySol ?? 0));
  const initialMc = Math.round(5200 + initBuy * 1800);
  const initialFee = Number((initBuy * 0.003).toFixed(4));

  const coin: Coin = {
    mint,
    name: input.name.trim(),
    ticker: input.ticker.trim().toUpperCase().replace(/^\$/, ""),
    description: input.description.trim() || "Launched on callout.fun — 80% dev fees to 5x+ pump.fun callers.",
    imageUrl:
      input.imageUrl?.trim() ||
      `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(input.ticker)}&backgroundColor=1b1d28`,
    creatorWallet: input.creatorWallet || DEMO_CALLER_WALLET,
    vaultAddress: `Vault${mint.slice(0, 32)}`,
    phase: "BONDING_CURVE",
    bondingCurveProgress: Math.min(95, Math.round(8 + initBuy * 4)),
    marketCap: initialMc,
    priceUsd: initialMc / 1_000_000_000,
    volume24h: Math.round(initBuy * 180),
    holders: 1,
    bondingCurveFeesSol: Math.max(0.05, initialFee),
    pumpSwapFeesSol: 0,
    totalFeePoolSol: Math.max(0.05, initialFee),
    lifetimeFeesPaidSol: 0,
    roundNumber: store.currentRound,
    roundEndsAt: hoursFromNow(ROUND_DURATION_HOURS),
    createdAt: new Date().toISOString(),
    twitter: input.twitter,
    telegram: input.telegram,
    website: input.website,
  };

  store.coins.unshift(coin);
  store.ticker.unshift({
    id: `tk-${Date.now()}`,
    type: "LAUNCH",
    walletShort: `${coin.creatorWallet.slice(0, 4)}...${coin.creatorWallet.slice(-4)}`,
    action: "launched",
    ticker: coin.ticker,
    amountLabel: "80% caller pool",
    mint: coin.mint,
    timestamp: new Date().toISOString(),
  });
  store.ticker = store.ticker.slice(0, 20);

  recalculateAllPayouts(store);
  return coin;
}

export function claimCallerRewards(
  wallet: string,
  calloutId?: string
): { claimedTotalSol: number; claimedIds: string[]; txSignature: string } {
  const store = getStore();
  const targets = store.callouts.filter(
    (c) =>
      c.callerWallet === wallet &&
      !c.claimed &&
      c.estimatedPayoutSol > 0 &&
      (!calloutId || c.id === calloutId)
  );

  let claimedTotalSol = 0;
  const claimedIds: string[] = [];
  const txSignature = `5Claim${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;

  for (const c of targets) {
    const amount = c.estimatedPayoutSol;
    claimedTotalSol += amount;
    c.claimed = true;
    c.claimedSol = amount;
    c.status = "PAID";
    c.claimTx = txSignature;
    claimedIds.push(c.id);

    const coin = store.coins.find((x) => x.mint === c.mint);
    if (coin) {
      coin.lifetimeFeesPaidSol = Number((coin.lifetimeFeesPaidSol + amount).toFixed(4));
    }

    store.ticker.unshift({
      id: `tk-claim-${Date.now()}-${c.id}`,
      type: "CLAIM",
      walletShort: `${wallet.slice(0, 4)}...${wallet.slice(-4)}`,
      action: `claimed ${amount.toFixed(2)} SOL (${c.peakMultiple}x) on`,
      ticker: c.coinTicker,
      amountLabel: `+${amount.toFixed(2)} SOL`,
      mint: c.mint,
      timestamp: new Date().toISOString(),
    });
  }

  store.totalSolPaidToCallers = Number(
    (store.totalSolPaidToCallers + claimedTotalSol).toFixed(4)
  );
  store.ticker = store.ticker.slice(0, 20);

  return {
    claimedTotalSol: Number(claimedTotalSol.toFixed(4)),
    claimedIds,
    txSignature,
  };
}

export function runRoundSettlement(): {
  roundSettled: number;
  buybacksExecuted: BuybackEvent[];
  totalBuybackSol: number;
} {
  const store = getStore();
  const settledRound = store.currentRound;
  const buybacksExecuted: BuybackEvent[] = [];
  let totalBuybackSol = 0;

  for (const coin of store.coins) {
    const coinCallouts = store.callouts.filter((c) => c.mint === coin.mint);
    const dist = calculateRoundDistribution(coin, coinCallouts);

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
      store.buybacks.unshift(evt);
      totalBuybackSol += dist.buybackSol;
      store.totalSolSweptToBuyback = Number(
        (store.totalSolSweptToBuyback + dist.buybackSol).toFixed(4)
      );
      store.totalCallBurned += callBought;

      // Reset swept fees for the next round
      coin.bondingCurveFeesSol = Number((0.15 + Math.random() * 0.4).toFixed(3));
      coin.pumpSwapFeesSol = 0;

      store.ticker.unshift({
        id: `tk-bb-${Date.now()}-${coin.ticker}`,
        type: "BUYBACK",
        walletShort: "Vault",
        action: `swept ${dist.buybackSol.toFixed(2)} SOL from $${coin.ticker} (<5x) → burned`,
        ticker: PLATFORM_TOKEN.TICKER,
        amountLabel: `${(callBought / 1000).toFixed(0)}K $CALL`,
        timestamp: new Date().toISOString(),
      });
    }

    coin.roundNumber = settledRound + 1;
    coin.roundEndsAt = hoursFromNow(ROUND_DURATION_HOURS);
  }

  store.currentRound = settledRound + 1;
  store.ticker = store.ticker.slice(0, 20);
  recalculateAllPayouts(store);

  return {
    roundSettled: settledRound,
    buybacksExecuted,
    totalBuybackSol: Number(totalBuybackSol.toFixed(4)),
  };
}

export function simulateCoinPump(mint: string, multiplier: number): Coin | null {
  const store = getStore();
  const coin = store.coins.find((c) => c.mint === mint);
  if (!coin) return null;

  const mult = Math.max(1.05, Math.min(5, multiplier));
  const addedVol = Math.round(coin.marketCap * (mult - 1) * 1.4);
  coin.marketCap = Math.round(coin.marketCap * mult);
  coin.priceUsd = coin.marketCap / 1_000_000_000;
  coin.volume24h += addedVol;
  coin.holders += Math.round(12 * mult);

  if (coin.marketCap >= 69_000) {
    coin.phase = "PUMPSWAP";
    coin.bondingCurveProgress = 100;
    coin.pumpSwapFeesSol = Number(
      (coin.pumpSwapFeesSol + (addedVol * 0.004) / 180).toFixed(3)
    );
  } else {
    coin.bondingCurveProgress = Math.min(
      99,
      Math.round((coin.marketCap / 69_000) * 100)
    );
    coin.bondingCurveFeesSol = Number(
      (coin.bondingCurveFeesSol + (addedVol * 0.003) / 180).toFixed(3)
    );
  }

  for (const c of store.callouts) {
    if (c.mint === mint) {
      c.currentMc = coin.marketCap;
      c.peakMc = Math.max(c.peakMc, coin.marketCap);
      c.twap5mMc = Math.round(coin.marketCap * 0.97);
    }
  }

  recalculateAllPayouts(store);
  return coin;
}

export function getFlywheelStats(): FlywheelStats {
  const store = getStore();
  return {
    platformTokenTicker: PLATFORM_TOKEN.TICKER,
    platformTokenMint: PLATFORM_TOKEN.MINT,
    platformTokenMc: 1_840_000 + Math.round(store.totalSolSweptToBuyback * 420),
    totalSolSweptToBuyback: store.totalSolSweptToBuyback,
    totalCallBurned: store.totalCallBurned,
    totalSolPaidToCallers: store.totalSolPaidToCallers,
    totalQualified5xCalls: store.callouts.filter((c) => c.sustained5x).length,
    currentRound: store.currentRound,
    nextSettlementAt: store.coins[0]?.roundEndsAt ?? hoursFromNow(ROUND_DURATION_HOURS),
    recentBuybacks: store.buybacks.slice(0, 20),
  };
}
