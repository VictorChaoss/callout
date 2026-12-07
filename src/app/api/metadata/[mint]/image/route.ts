import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/db/supabase";

interface CachedImage {
  kind: "binary" | "redirect";
  mime?: string;
  buf?: Buffer;
  url?: string;
}

// In-memory cache + deduplication so launch bot bursts hit Supabase at most ONCE
const imageCache = new Map<string, CachedImage>();
const inFlight = new Map<string, Promise<CachedImage | null>>();

async function loadImage(mint: string): Promise<CachedImage | null> {
  const cached = imageCache.get(mint);
  if (cached) return cached;

  const existing = inFlight.get(mint);
  if (existing) return existing;

  const promise = (async (): Promise<CachedImage | null> => {
    const sb = getSupabaseAdmin();
    if (!sb) return null;

    const { data: coin } = await sb
      .from("coins")
      .select("image_url")
      .eq("mint", mint)
      .single();

    const raw = coin?.image_url ? String(coin.image_url) : "";
    if (raw.startsWith("data:")) {
      const [header, b64] = raw.split(",");
      const mime = header.match(/data:(.*?);/)?.[1] || "image/png";
      const result: CachedImage = {
        kind: "binary",
        mime,
        buf: Buffer.from(b64, "base64"),
      };
      imageCache.set(mint, result);
      return result;
    }
    if (raw.startsWith("http")) {
      const result: CachedImage = { kind: "redirect", url: raw };
      imageCache.set(mint, result);
      return result;
    }
    return null;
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
  const img = await loadImage(mint);

  if (img?.kind === "binary" && img.buf) {
    return new NextResponse(new Uint8Array(img.buf), {
      headers: {
        "Content-Type": img.mime || "image/png",
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "CDN-Cache-Control": "public, s-maxage=31536000, immutable",
        "Vercel-CDN-Cache-Control": "public, s-maxage=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  if (img?.kind === "redirect" && img.url) {
    return NextResponse.redirect(img.url, 302);
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.calloutpad.xyz";
  return NextResponse.redirect(`${baseUrl}/logo.png`, 302);
}
