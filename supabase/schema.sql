-- =============================================================================
-- $CALLOUT — SUPABASE POSTGRES SCHEMA
-- Paste this entire file into Supabase -> SQL Editor -> Run
-- =============================================================================

-- 1. Protocol Global State (singleton row id = 1)
create table if not exists protocol_state (
  id integer primary key default 1 check (id = 1),
  current_round integer not null default 1,
  total_sol_swept_to_buyback numeric(18, 6) not null default 0,
  total_callout_burned numeric(24, 2) not null default 0,
  total_sol_paid_to_callers numeric(18, 6) not null default 0,
  next_settlement_at timestamptz not null default (now() + interval '6 hours'),
  updated_at timestamptz not null default now()
);

insert into protocol_state (id) values (1) on conflict (id) do nothing;

-- 2. Coins Launched Through $CALLOUT
create table if not exists coins (
  mint text primary key,
  name text not null,
  ticker text not null,
  description text not null default '',
  image_url text not null default '',
  creator_wallet text not null,
  vault_address text not null,
  quote_pair text not null default 'SOL' check (quote_pair in ('SOL', 'USDC', 'CUSTOM')),
  quote_mint text,
  phase text not null default 'BONDING_CURVE' check (phase in ('BONDING_CURVE', 'PUMPSWAP')),
  bonding_curve_progress integer not null default 0,
  market_cap numeric(18, 2) not null default 5200,
  price_usd numeric(24, 12) not null default 0.0000052,
  volume_24h numeric(18, 2) not null default 0,
  holders integer not null default 1,
  bonding_curve_fees_sol numeric(18, 6) not null default 0,
  pumpswap_fees_sol numeric(18, 6) not null default 0,
  lifetime_fees_paid_sol numeric(18, 6) not null default 0,
  round_number integer not null default 1,
  round_ends_at timestamptz not null default (now() + interval '6 hours'),
  twitter text,
  telegram text,
  website text,
  created_at timestamptz not null default now()
);

create index if not exists idx_coins_created_at on coins (created_at desc);
create index if not exists idx_coins_phase on coins (phase);

-- 3. Native Pump.fun Callouts Indexed for $CALLOUT Coins
create table if not exists callouts (
  id text primary key,
  pump_callout_id text unique not null,
  mint text not null references coins (mint) on delete cascade,
  caller_wallet text not null,
  caller_handle text not null default '',
  caller_followers integer not null default 0,
  caller_hit_rate numeric(6, 4) not null default 0.25,
  calls_last_24h integer not null default 1,
  dumped_on_call boolean not null default false,
  unique_buyers_after_call integer not null default 0,
  disqualified_reason text,
  entry_mc numeric(18, 2) not null,
  current_mc numeric(18, 2) not null,
  peak_mc numeric(18, 2) not null,
  twap_5m_mc numeric(18, 2) not null,
  current_multiple numeric(10, 2) not null default 1,
  peak_multiple numeric(10, 2) not null default 1,
  sustained_5x boolean not null default false,
  status text not null default 'TRACKING'
    check (status in ('TRACKING', 'QUALIFIED_5X', 'PAID', 'MISSED', 'DISQUALIFIED')),
  weight_score numeric(12, 4) not null default 0,
  estimated_payout_sol numeric(18, 6) not null default 0,
  claimed_sol numeric(18, 6) not null default 0,
  claimed boolean not null default false,
  claim_tx text,
  thesis text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_callouts_mint on callouts (mint);
create index if not exists idx_callouts_caller_wallet on callouts (caller_wallet);
create index if not exists idx_callouts_created_at on callouts (created_at desc);

-- 4. Trade & Price Samples (Powers 5m TWAP, 25+ Unique Buyers, & 15m No-Dump Check)
create table if not exists price_samples (
  id bigserial primary key,
  mint text not null references coins (mint) on delete cascade,
  trader_wallet text not null,
  is_buy boolean not null,
  sol_amount numeric(18, 6) not null default 0,
  token_amount numeric(24, 4) not null default 0,
  market_cap numeric(18, 2) not null,
  tx_signature text,
  created_at timestamptz not null default now()
);

create index if not exists idx_price_samples_mint_ts on price_samples (mint, created_at desc);
create index if not exists idx_price_samples_trader on price_samples (mint, trader_wallet, created_at desc);

-- 5. $CALLOUT Buyback & Burn Ledger
create table if not exists buybacks (
  id text primary key,
  round_number integer not null,
  source_mint text not null,
  source_ticker text not null,
  sol_swept numeric(18, 6) not null,
  callout_tokens_bought numeric(24, 2) not null,
  burned boolean not null default true,
  tx_signature text not null,
  reason text not null default 'NO_5X_CALLOUTS',
  created_at timestamptz not null default now()
);

create index if not exists idx_buybacks_created_at on buybacks (created_at desc);

-- Enable Row Level Security (public read, service_role full write)
alter table protocol_state enable row level security;
alter table coins enable row level security;
alter table callouts enable row level security;
alter table price_samples enable row level security;
alter table buybacks enable row level security;

create policy "Public read protocol_state" on protocol_state for select using (true);
create policy "Public read coins" on coins for select using (true);
create policy "Public read callouts" on callouts for select using (true);
create policy "Public read buybacks" on buybacks for select using (true);
