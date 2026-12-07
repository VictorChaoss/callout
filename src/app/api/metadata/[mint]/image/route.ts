import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/db/supabase";

export async function GET(
  _req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data: coin } = await sb
      .from("coins")
      .select("image_url")
      .eq("mint", mint)
      .single();

    const raw = coin?.image_url ? String(coin.image_url) : "";

    if (raw.startsWith("data:")) {
      const [header, b64] = raw.split(",");
      const mime = header.match(/data:(.*?);/)?.[1] || "image/png";
      const buf = Buffer.from(b64, "base64");
      return new NextResponse(buf, {
        headers: {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=31536000, immutable",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    if (raw.startsWith("http")) {
      return NextResponse.redirect(raw, 302);
    }
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.calloutpad.xyz";
  return NextResponse.redirect(`${baseUrl}/logo.png`, 302);
}
