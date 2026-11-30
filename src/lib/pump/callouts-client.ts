import { PUMP_FRONTEND_API_BASE, PUMP_OFFICIAL_API_BASE } from "./constants";

export interface RawPumpCallout {
  id: string;
  mint: string;
  user: string; // Caller's Solana wallet pubkey
  username?: string;
  entryMarketCap: number;
  text?: string;
  createdTimestamp: number;
  followersCount?: number;
}

/**
 * Fetches live native callouts from Pump.fun.
 * Supports both the official Developer API (api.pump.fun/v1 with `content.read` scope)
 * and the public frontend API (frontend-api-v3.pump.fun/callouts).
 */
export async function fetchNativePumpCallouts(
  trackedMints: Set<string>
): Promise<RawPumpCallout[]> {
  const apiKey = process.env.PUMP_API_KEY;
  const endpoint = apiKey
    ? `${PUMP_OFFICIAL_API_BASE}/callouts?limit=50`
    : `${PUMP_FRONTEND_API_BASE}/callouts?limit=50`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        Accept: "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      next: { revalidate: 10 },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    const list: Record<string, unknown>[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.callouts)
        ? data.callouts
        : [];

    return list
      .map((item): RawPumpCallout => ({
        id: String(item.id ?? item.callout_id ?? ""),
        mint: String(item.mint ?? item.token_mint ?? ""),
        user: String(item.user ?? item.caller_wallet ?? item.creator ?? ""),
        username: item.username ? String(item.username) : undefined,
        entryMarketCap: Number(item.entry_market_cap ?? item.market_cap ?? 0),
        text: item.text ? String(item.text) : undefined,
        createdTimestamp: Number(item.created_timestamp ?? Date.now()),
        followersCount: item.followers_count ? Number(item.followers_count) : undefined,
      }))
      .filter((c) => c.id && c.mint && trackedMints.has(c.mint));
  } catch {
    // Gracefully fall back when offline or rate-limited
    return [];
  }
}
