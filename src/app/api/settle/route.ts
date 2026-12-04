import { NextResponse } from "next/server";
import { settleCurrentRound } from "@/lib/db/repository";
import {
  executeCalloutBuybackOnChain,
  sweepCreatorVaultOnChain,
} from "@/lib/solana/settlement-executor";

export async function POST(req: Request) {
  // Optional CRON_SECRET guard for production scheduled settlement calls
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const sweep = await sweepCreatorVaultOnChain().catch(() => ({
      signature: null,
      live: false,
    }));
    const result = await settleCurrentRound();

    let buybackTx: string | null = null;
    if (
      process.env.AUTO_BUYBACK_ENABLED === "true" &&
      result.totalBuybackSol > 0.005
    ) {
      const bb = await executeCalloutBuybackOnChain(result.totalBuybackSol).catch(
        () => null
      );
      buybackTx = bb?.signature ?? null;
    }

    return NextResponse.json({
      ...result,
      sweepSignature: sweep.signature,
      buybackTx,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Settlement failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
