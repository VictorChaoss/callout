import { NextResponse } from "next/server";
import { createCoinRecord, listCoins } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await listCoins();
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load coins";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || !body?.ticker) {
      return NextResponse.json(
        { error: "Name and ticker are required" },
        { status: 400 }
      );
    }

    const coin = await createCoinRecord({
      mint: body.mint ? String(body.mint) : undefined,
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      creatorWallet: String(body.creatorWallet ?? ""),
      vaultAddress: body.vaultAddress ? String(body.vaultAddress) : undefined,
      quotePair: (body.quotePair as "SOL" | "USDC" | "CUSTOM") ?? "SOL",
      quoteMint: body.quoteMint ? String(body.quoteMint) : undefined,
      initialBuySol: Number(body.initialBuySol ?? 0),
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });

    return NextResponse.json({ coin }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid request payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
