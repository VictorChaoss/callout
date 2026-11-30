import { NextResponse } from "next/server";
import { getStore, simulateCoinPump } from "@/lib/store";
import { calculateRoundDistribution } from "@/lib/pump/fees-engine";

export async function GET(
  _req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const store = getStore();
  const coin = store.coins.find((c) => c.mint === mint);

  if (!coin) {
    return NextResponse.json({ error: "Coin not found" }, { status: 404 });
  }

  const callouts = store.callouts
    .filter((c) => c.mint === mint)
    .sort((a, b) => b.weightScore - a.weightScore || b.currentMultiple - a.currentMultiple);

  const distribution = calculateRoundDistribution(coin, callouts);

  return NextResponse.json({
    coin,
    callouts,
    distribution,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const body = await req.json().catch(() => ({}));
  const multiplier = Number(body?.multiplier ?? 1.35);

  const coin = simulateCoinPump(mint, multiplier);
  if (!coin) {
    return NextResponse.json({ error: "Coin not found" }, { status: 404 });
  }

  const store = getStore();
  const callouts = store.callouts
    .filter((c) => c.mint === mint)
    .sort((a, b) => b.weightScore - a.weightScore || b.currentMultiple - a.currentMultiple);
  const distribution = calculateRoundDistribution(coin, callouts);

  return NextResponse.json({ coin, callouts, distribution });
}
