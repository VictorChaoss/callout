import { NextResponse } from "next/server";
import { getWalletClaims, markRewardsClaimed } from "@/lib/db/repository";
import { DEMO_CALLER_WALLET } from "@/lib/pump/constants";
import { loadVaultAuthority, verifyWalletSignature } from "@/lib/solana/connection";
import { sendSolFromVault } from "@/lib/solana/settlement-executor";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const wallet = searchParams.get("wallet")?.trim();
  if (!wallet) {
    return NextResponse.json({
      wallet: "",
      claimableSol: 0,
      claimedSol: 0,
      callouts: [],
    });
  }
  const result = await getWalletClaims(wallet);
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const wallet = String(body?.wallet || "").trim();
    if (!wallet) {
      return NextResponse.json({ error: "Wallet is required" }, { status: 400 });
    }
    const calloutId = body?.calloutId ? String(body.calloutId) : undefined;

    // When live Vault Authority is configured on mainnet, require Ed25519 wallet signature proof
    const liveVault = loadVaultAuthority();
    if (liveVault) {
      const signatureBase58 = String(body?.signature ?? "");
      const message = String(body?.message ?? "");
      const valid = verifyWalletSignature({
        walletAddress: wallet,
        message,
        signatureBase58,
      });
      if (!valid) {
        return NextResponse.json(
          { error: "Invalid wallet signature for mainnet SOL claim" },
          { status: 401 }
        );
      }
    }

    const preview = await getWalletClaims(wallet);
    const targetSol = calloutId
      ? preview.callouts.find((c) => c.id === calloutId && !c.claimed)
          ?.estimatedPayoutSol ?? 0
      : preview.claimableSol;

    if (targetSol <= 0) {
      return NextResponse.json(
        { claimedTotalSol: 0, claimedIds: [], txSignature: "" },
        { status: 200 }
      );
    }

    // Broadcast real SOL transfer from Escrow Vault (or clean sim signature if vault not set)
    const { signature } = await sendSolFromVault(wallet, targetSol);
    const result = await markRewardsClaimed(wallet, calloutId, signature);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process claim";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
