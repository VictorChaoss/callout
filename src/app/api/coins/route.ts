import { NextResponse } from "next/server";
import { addLaunchedCoin, getStore } from "@/lib/store";
import { calculateRoundDistribution } from "@/lib/pump/fees-engine";

export async function GET() {
  const store = getStore();
  const coinsWithStats = store.coins.map((coin) => {
    const coinCallouts = store.callouts.filter((c) => c.mint === coin.mint);
    const dist = calculateRoundDistribution(coin, coinCallouts);
    const topMultiple = coinCallouts.reduce(
      (max, c) => Math.max(max, c.currentMultiple),
      0
    );
    return {
      ...coin,
      calloutsCount: coinCallouts.length,
      qualified5xCount: dist.payouts.length,
      payoutMode: dist.payoutMode,
      requiredMultiple: dist.requiredMultiple,
      topMultiple,
    };
  });

  return NextResponse.json({
    coins: coinsWithStats,
    ticker: store.ticker,
    currentRound: store.currentRound,
  });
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

    const coin = addLaunchedCoin({
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      creatorWallet: String(body.creatorWallet ?? ""),
      initialBuySol: Number(body.initialBuySol ?? 0),
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });

    return NextResponse.json({ coin }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
