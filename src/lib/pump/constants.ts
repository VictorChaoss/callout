// Official Pump.fun & PumpSwap Mainnet Program IDs
export const PUMP_PROGRAM_ID = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
export const PUMPSWAP_AMM_PROGRAM_ID = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";

// Pump.fun Native Callouts API endpoints
export const PUMP_FRONTEND_API_BASE = "https://frontend-api-v3.pump.fun";
export const PUMP_OFFICIAL_API_BASE = "https://api.pump.fun/v1";

// Protocol Economics (locked in)
export const FEE_SPLIT = {
  CALLERS_BPS: 8000, // 80% to qualifying 5x+ callers (or $CALL buyback if 0 qualify)
  DEV_BPS: 1000, // 10% to coin deployer
  PLATFORM_BPS: 1000, // 10% to platform treasury
} as const;

export const MIN_QUALIFYING_MULTIPLE = 2.0; // 2x+ (5m TWAP) unlocks fee pool payouts
export const HIGH_MC_THRESHOLD_USD = 250_000;
export const WATERFALL_MIN_MULTIPLE = 2.0;
export const PAYOUT_TIER_BOOSTS = {
  BASE_2X: 1.0, // 2.0x - 4.99x
  BOOST_5X: 2.5, // 5.0x - 9.99x
  SNIPER_10X: 4.0, // 10.0x+
} as const;
export const TWAP_WINDOW_MINUTES = 5; // Must sustain multiple across 5m TWAP (anti-wick)
export const ROUND_DURATION_HOURS = 6; // Settlement crank interval
export const VANITY_SUFFIX = "call"; // Recognizable mint suffix on terminals

// Anti-Abuse, Anti-Dump & Equality Rules
export const ANTI_ABUSE = {
  MAX_ELIGIBLE_CALLS_PER_24H: 5, // Only first 5 calls/day per wallet count (kills shotgun bots)
  MIN_HIT_RATE_FLOOR: 0.1, // <10% 7d hit-rate = disqualified spammer
  NO_DUMP_WINDOW_MINUTES: 15, // Selling >50% of bag within 15m of call forfeits payout
  MAX_SELL_RATIO_IN_WINDOW: 0.5,
  MIN_ENTRY_MC_USD: 8_000, // Blocks block-0 sniper bots under $8K MC
  MIN_POST_CALL_UNIQUE_BUYERS: 25, // Blocks 2-wallet wash pumps
  MAX_WALLET_SHARE_RATIO: 0.25, // 25% max pool cap per wallet when >= 4 callers qualify
  MIN_WALLET_AGE_DAYS: 14, // Or holds minimum $CALLOUT balance
} as const;

export const PLATFORM_TOKEN = {
  NAME: "CALLOUT",
  TICKER: "CALLOUT",
  MINT: "CaLL9xK2vR8pN4mW7qT5zJ1yH6bF3dE8uA4sG2nPcall",
} as const;

export const DEMO_CALLER_WALLET = "7xK9mP4vR2qT8nW5zJ1yH6bF3dE8uA4sG2nP9kL3";
export const DEMO_CALLER_HANDLE = "@trench_god";
