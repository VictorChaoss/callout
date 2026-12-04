import { NextResponse } from "next/server";
import { preparePumpLaunchTransaction } from "@/lib/solana/launch-builder";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || !body?.ticker || !body?.creatorWallet) {
      return NextResponse.json(
        { error: "name, ticker, and creatorWallet are required" },
        { status: 400 }
      );
    }

    const prepared = await preparePumpLaunchTransaction({
      creatorWallet: String(body.creatorWallet),
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageBase64OrUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      liquidityPair: (body.liquidityPair as "SOL" | "USDC" | "CUSTOM") ?? "SOL",
      customQuoteMint: body.customQuoteMint
        ? String(body.customQuoteMint)
        : undefined,
      initialBuySol: Number(body.initialBuySol ?? 0),
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });

    return NextResponse.json(prepared);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to prepare launch tx";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
