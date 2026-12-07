import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/launch/buy
 * Builds an unsigned Pump.fun `buy` VersionedTransaction via PumpPortal
 * so the launching dev can sign and buy directly into their own wallet
 * right after the Escrow Vault deploys the coin.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const publicKey = String(body?.publicKey ?? "").trim();
    const mint = String(body?.mint ?? "").trim();
    const amountSol = Number(body?.amountSol ?? 0);

    if (!publicKey || !mint || !Number.isFinite(amountSol) || amountSol <= 0) {
      return NextResponse.json(
        { error: "publicKey, mint, and positive amountSol are required" },
        { status: 400 }
      );
    }

    const res = await fetch("https://pumpportal.fun/api/trade-local", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicKey,
        action: "buy",
        mint,
        denominatedInSol: "true",
        amount: amountSol,
        slippage: 15,
        priorityFee: 0.002,
        pool: "pump",
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `Failed to build initial buy tx (${res.status}): ${errText}` },
        { status: 502 }
      );
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    const txBase64 = Buffer.from(bytes).toString("base64");
    return NextResponse.json({ txBase64 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to build initial buy tx";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
