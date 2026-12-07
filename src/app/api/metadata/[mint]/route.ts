import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/db/supabase";

// In-memory cache + promise deduplication so 500+ Pump.fun launch bots
// hitting /api/metadata/<mint> in the same second only ever make 1 Supabase query!
const metadataCache = new Map<string, Record<string, unknown>>();
const inFlight = new Map<string, Promise<Record<string, unknown> | null>>();

async function loadMetadata(mint: string): Promise<Record<string, unknown> | null> {
  const cached = metadataCache.get(mint);
  if (cached) return cached;

  const existing = inFlight.get(mint);
  if (existing) return existing;

  const promise = (async () => {
    const sb = getSupabaseAdmin();
    if (!sb) return null;

    const { data: coin } = await sb
      .from("coins")
      .select("mint, name, ticker, description, image_url, twitter, telegram, website")
      .eq("mint", mint)
      .single();

    if (!coin) return null;

    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.calloutpad.xyz";
    const image =
      coin.image_url && String(coin.image_url).startsWith("http")
        ? String(coin.image_url)
        : `${baseUrl}/api/metadata/${mint}/image`;

    const payload: Record<string, unknown> = {
      name: coin.name,
      symbol: coin.ticker,
      description: coin.description || `Launched on $CALLOUT (${baseUrl})`,
      image,
      showName: true,
      createdOn: "https://pump.fun",
      ...(coin.twitter ? { twitter: coin.twitter } : {}),
      ...(coin.telegram ? { telegram: coin.telegram } : {}),
      ...(coin.website ? { website: coin.website } : {}),
    };

    metadataCache.set(mint, payload);
    return payload;
  })().finally(() => {
    inFlight.delete(mint);
  });

  inFlight.set(mint, promise);
  return promise;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const payload = await loadMetadata(mint);

  if (!payload) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "CDN-Cache-Control": "public, s-maxage=31536000, immutable",
      "Vercel-CDN-Cache-Control": "public, s-maxage=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
