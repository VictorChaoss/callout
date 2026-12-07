import { NextResponse } from "next/server";
import { Keypair } from "@solana/web3.js";
import { loadVaultAuthority } from "@/lib/solana/connection";
import {
  DEPLOY_FEE_SOL,
  deployCoinWithVaultAsCreator,
} from "@/lib/solana/launch-builder";
import { createCoinRecord } from "@/lib/db/repository";
import { getSupabaseAdmin } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

/**
 * GET /api/launch/prepare -> returns Escrow Vault pubkey & exact deploy fee (0.025 SOL)
 * Also runs a fast 4s Supabase health check so a user is never asked to send
 * 0.025 SOL deploy rent if the database is currently rebooting/unavailable.
 */
export async function GET() {
  const vault = loadVaultAuthority();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const check = Promise.race([
        sb.from("protocol_state").select("current_round").eq("id", 1).single(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Database timeout")), 4000)
        ),
      ]);
      const res = await check;
      if (res.error) {
        return NextResponse.json(
          { error: "Database temporarily unavailable. Please retry in a few seconds." },
          { status: 503 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Database is currently rebooting or overloaded. Please retry in a few seconds." },
        { status: 503 }
      );
    }
  }
  return NextResponse.json({
    vaultAddress: vault ? vault.publicKey.toBase58() : null,
    deployFeeSol: DEPLOY_FEE_SOL,
  });
}

/**
 * POST /api/launch/prepare:
 * 1. Allocates fresh mint keypair & saves metadata in Supabase so
 *    https://www.calloutpad.xyz/api/metadata/<mint> is immediately live
 * 2. Verifies dev's 0.025 SOL funding tx & deploys on Pump.fun with Vault as Creator
 * 3. Rolls back Supabase row if on-chain deploy fails (no ghost coins!)
 */
export async function POST(req: Request) {
  let createdMint: string | null = null;
  try {
    const body = await req.json();
    if (!body?.name || !body?.ticker || !body?.creatorWallet || !body?.fundingSignature) {
      return NextResponse.json(
        { error: "name, ticker, creatorWallet, and fundingSignature are required" },
        { status: 400 }
      );
    }

    const vault = loadVaultAuthority();
    if (!vault) {
      return NextResponse.json(
        { error: "Protocol Escrow Vault is not configured" },
        { status: 500 }
      );
    }

    const mintKeypair = Keypair.generate();
    const mint = mintKeypair.publicKey.toBase58();
    const vaultAddress = vault.publicKey.toBase58();
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.calloutpad.xyz";
    const metadataUri = `${baseUrl}/api/metadata/${mint}`;

    // 1. Pre-register coin in Supabase so metadataUri is live for Pump.fun & indexers
    const coin = await createCoinRecord({
      mint,
      vaultAddress,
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
    createdMint = mint;

    // 2. Verify funding & broadcast Pump.fun create tx signed by [Vault, Mint]
    const deployed = await deployCoinWithVaultAsCreator({
      mintKeypair,
      metadataUri,
      creatorWallet: String(body.creatorWallet),
      fundingSignature: String(body.fundingSignature),
      name: String(body.name),
      ticker: String(body.ticker),
    });

    return NextResponse.json({
      coin,
      createSignature: deployed.createSignature,
      metadataUri: deployed.metadataUri,
    });
  } catch (err) {
    // Roll back pre-registered coin row if on-chain deploy failed
    if (createdMint) {
      const sb = getSupabaseAdmin();
      if (sb) {
        await sb.from("coins").delete().eq("mint", createdMint);
      }
    }
    const message = err instanceof Error ? err.message : "Failed to deploy coin";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
