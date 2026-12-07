import { NextResponse } from "next/server";
import { Keypair } from "@solana/web3.js";
import { loadVaultAuthority } from "@/lib/solana/connection";
import { buildAtomicDevLaunchTx } from "@/lib/solana/launch-builder";
import { createCoinRecord } from "@/lib/db/repository";
import { getSupabaseAdmin } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

/**
 * GET /api/launch/prepare -> returns Escrow Vault pubkey & fast DB health check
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
  });
}

/**
 * POST /api/launch/prepare:
 * 1. Allocates fresh mint keypair & saves metadata in Supabase so
 *    https://www.calloutpad.xyz/api/metadata/<mint> is immediately live
 * 2. Builds atomic 1-click Pump.fun create (+ optional buy) tx paid by devWallet
 *    with `creator` permanently locked to our Escrow Vault on-chain
 * 3. Partially signs with mintKeypair and returns txBase64 for Phantom to sign
 */
export async function POST(req: Request) {
  let createdMint: string | null = null;
  try {
    const body = await req.json();
    if (!body?.name || !body?.ticker || !body?.creatorWallet) {
      return NextResponse.json(
        { error: "name, ticker, and creatorWallet are required" },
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
    const initialBuySol = Math.max(0, Number(body.initialBuySol ?? 0));

    // 1. Pre-register coin in Supabase so metadataUri is immediately live for indexers
    const coin = await createCoinRecord({
      mint,
      vaultAddress,
      name: String(body.name),
      ticker: String(body.ticker),
      description: String(body.description ?? ""),
      imageUrl: body.imageUrl ? String(body.imageUrl) : undefined,
      quotePair: (body.liquidityPair as "SOL" | "USDC" | "CUSTOM") ?? "SOL",
      quoteMint: body.customQuoteMint ? String(body.customQuoteMint) : undefined,
      initialBuySol,
      creatorWallet: String(body.creatorWallet),
      twitter: body.twitter ? String(body.twitter) : undefined,
      telegram: body.telegram ? String(body.telegram) : undefined,
      website: body.website ? String(body.website) : undefined,
    });
    createdMint = mint;

    // 2. Build atomic dev-wallet Pump.fun create (+ buy) tx locked to Escrow Vault
    const built = await buildAtomicDevLaunchTx({
      devWallet: String(body.creatorWallet),
      mintKeypair,
      metadataUri,
      name: String(body.name),
      ticker: String(body.ticker),
      initialBuySol,
    });

    return NextResponse.json({
      coin,
      txBase64: built.txBase64,
      mint: built.mint,
      metadataUri: built.metadataUri,
    });
  } catch (err) {
    if (createdMint) {
      const sb = getSupabaseAdmin();
      if (sb) {
        await sb.from("coins").delete().eq("mint", createdMint);
      }
    }
    const message =
      err instanceof Error ? err.message : "Failed to prepare launch transaction";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/launch/prepare?mint=<mint>&creatorWallet=<wallet>
 * Cleans up a pre-registered coin row if the dev cancels the Phantom popup
 * or the on-chain create transaction fails/expires (prevents ghost coins).
 */
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mint = searchParams.get("mint")?.trim();
    const creatorWallet = searchParams.get("creatorWallet")?.trim();
    if (!mint || !creatorWallet) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
      await sb
        .from("coins")
        .delete()
        .eq("mint", mint)
        .eq("creator_wallet", creatorWallet)
        .gte("created_at", fiveMinAgo);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
