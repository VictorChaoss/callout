import { NextResponse } from "next/server";
import { claimCallerRewards, getStore } from "@/lib/store";
import { DEMO_CALLER_WALLET } from "@/lib/pump/constants";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const wallet = searchParams.get("wallet") || DEMO_CALLER_WALLET;
  const store = getStore();

  const walletCallouts = store.callouts.filter((c) => c.callerWallet === wallet);
  const claimableSol = Number(
    walletCallouts
      .filter((c) => !c.claimed && c.estimatedPayoutSol > 0)
      .reduce((sum, c) => sum + c.estimatedPayoutSol, 0)
      .toFixed(4)
  );
  const claimedSol = Number(
    walletCallouts
      .filter((c) => c.claimed)
      .reduce((sum, c) => sum + c.claimedSol, 0)
      .toFixed(4)
  );

  return NextResponse.json({
    wallet,
    claimableSol,
    claimedSol,
    callouts: walletCallouts,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const wallet = String(body?.wallet || DEMO_CALLER_WALLET);
    const calloutId = body?.calloutId ? String(body.calloutId) : undefined;

    const result = claimCallerRewards(wallet, calloutId);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to process claim" }, { status: 400 });
  }
}
