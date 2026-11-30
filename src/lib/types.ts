export type CoinPhase = "BONDING_CURVE" | "PUMPSWAP";

export interface Coin {
  mint: string;
  name: string;
  ticker: string;
  description: string;
  imageUrl: string;
  creatorWallet: string;
  vaultAddress: string;
  phase: CoinPhase;
  bondingCurveProgress: number; // 0-100
  marketCap: number; // USD
  priceUsd: number;
  volume24h: number;
  holders: number;
  // Accrued creator fees in current round
  bondingCurveFeesSol: number;
  pumpSwapFeesSol: number;
  totalFeePoolSol: number;
  lifetimeFeesPaidSol: number;
  roundNumber: number;
  roundEndsAt: string; // ISO
  createdAt: string; // ISO
  twitter?: string;
  telegram?: string;
  website?: string;
}

export type CalloutStatus =
  | "TRACKING"
  | "QUALIFIED_5X"
  | "PAID"
  | "MISSED"
  | "DISQUALIFIED";

export type DisqualifyReason =
  | "SHOTGUN_CAP"
  | "LOW_HIT_RATE"
  | "DUMPED_ON_CALL"
  | "LOW_ENTRY_MC"
  | "LOW_UNIQUE_BUYERS";

export interface NativeCallout {
  id: string;
  pumpCalloutId: string;
  mint: string;
  coinTicker: string;
  coinName: string;
  coinImageUrl: string;
  callerWallet: string;
  callerHandle: string;
  callerFollowers: number;
  callerHitRate: number; // 0.0 - 1.0
  callsLast24h?: number;
  dumpedOnCall?: boolean;
  uniqueBuyersAfterCall?: number;
  disqualifiedReason?: DisqualifyReason | null;
  entryMc: number;
  currentMc: number;
  peakMc: number;
  twap5mMc: number;
  currentMultiple: number;
  peakMultiple: number;
  sustained5x: boolean;
  status: CalloutStatus;
  weightScore: number;
  estimatedPayoutSol: number;
  claimedSol: number;
  claimed: boolean;
  claimTx?: string;
  thesis: string;
  createdAt: string; // ISO
}

export interface BuybackEvent {
  id: string;
  roundNumber: number;
  sourceMint: string;
  sourceTicker: string;
  solSwept: number;
  callTokensBought: number;
  burned: boolean;
  txSignature: string;
  timestamp: string;
  reason: "NO_5X_CALLOUTS" | "UNCLAIMED_ROLLOVER";
}

export interface TickerEvent {
  id: string;
  type: "CALLOUT" | "QUALIFIED_5X" | "CLAIM" | "LAUNCH" | "BUYBACK";
  walletShort: string;
  action: string;
  ticker: string;
  amountLabel?: string;
  mint?: string;
  timestamp: string;
}

export interface FlywheelStats {
  platformTokenTicker: string;
  platformTokenMint: string;
  platformTokenMc: number;
  totalSolSweptToBuyback: number;
  totalCallBurned: number;
  totalSolPaidToCallers: number;
  totalQualified5xCalls: number;
  currentRound: number;
  nextSettlementAt: string;
  recentBuybacks: BuybackEvent[];
}
