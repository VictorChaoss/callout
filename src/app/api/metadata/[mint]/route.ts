import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/db/supabase";

export async function GET(
  _req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ error: "Metadata unavailable" }, { status: 503 });
  }

  const { data: coin } = await sb
    .from("coins")
    .select("mint, name, ticker, description, image_url, twitter, telegram, website")
    .eq("mint", mint)
    .single();

  if (!coin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.calloutpad.xyz";

  const image =
    coin.image_url && String(coin.image_url).startsWith("http")
      ? String(coin.image_url)
      : `${baseUrl}/api/metadata/${mint}/image`;

  return NextResponse.json(
    {
      name: coin.name,
      symbol: coin.ticker,
      description: coin.description || `Launched on $CALLOUT (${baseUrl})`,
      image,
      showName: true,
      createdOn: "https://pump.fun",
      ...(coin.twitter ? { twitter: coin.twitter } : {}),
      ...(coin.telegram ? { telegram: coin.telegram } : {}),
      ...(coin.website ? { website: coin.website } : {}),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
