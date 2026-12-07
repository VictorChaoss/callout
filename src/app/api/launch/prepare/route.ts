import { NextResponse } from "next/server";
import { loadVaultAuthority } from "@/lib/solana/connection";
import {
  DEPLOY_FEE_SOL,
  deployCoinWithVaultAsCreator,
} from "@/lib/solana/launch-builder";
import { createCoinRecord } from "@/lib/db/repository";

/**
 * GET /api/launch/prepare -> returns Escrow Vault pubkey & exact deploy fee (0.025 SOL)
 * so the frontend can have the dev send the rent transfer before Vault creates the coin.
 */
export async function GET() {
  const vault = loadVaultAuthority();
  return NextResponse.json({
    vaultAddress: vault ? vault.publicKey.toBase58() : null,
    deployFeeSol: DEPLOY_FEE_SOL,
  });
}

/**
 * POST /api/launch/prepare -> verifies dev's 0.025 SOL funding tx, deploys coin on Pump.fun
 * with the Escrow Vault as on-chain Creator (locking 100% of creator fees into the Vault),
 * and registers the coin in Supabase.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || !body?.ticker || !body?.creatorWallet || !body?.fundingSignature) {
      return NextResponse.json(
        { error: "name, ticker, creatorWallet, and fundingSignature are required" },
        { status: 400 }
      );
    }

    const deployed = await deployCoinWithVaultAsCreator({
      creatorWallet: String(body.creatorWallet),
      fundingSignature: String(body.fundingSignature),
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageBase64OrUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      liquidityPair: (body.liquidityPair as "SOL" | "USDC" | "CUSTOM") ?? "SOL",
      customQuoteMint: body.customQuoteMint
        ? String(body.customQuoteMint)
        : undefined,
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });

    const coin = await createCoinRecord({
      mint: deployed.mint,
      vaultAddress: deployed.vaultAddress,
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      quotePair: (body.liquidityPair as "SOL" | "USDC" | "CUSTOM") ?? "SOL",
      quoteMint: body.customQuoteMint ? String(body.customQuoteMint) : undefined,
      initialBuySol: Number(body.initialBuySol ?? 0),
      creatorWallet: String(body.creatorWallet),
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });

    return NextResponse.json({
      coin,
      createSignature: deployed.createSignature,
      metadataUri: deployed.metadataUri,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to deploy coin";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
