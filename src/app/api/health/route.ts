import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/db/supabase";
import { loadVaultAuthority } from "@/lib/solana/connection";

export async function GET() {
  const vault = loadVaultAuthority();
  return NextResponse.json({
    status: "ok",
    services: {
      supabase: isSupabaseConfigured() ? "connected" : "demo_fallback",
      solanaRpc: process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim()
        ? "configured"
        : "public_default",
      vaultAuthority: vault ? vault.publicKey.toBase58() : "not_configured",
      pumpDeveloperApi: process.env.PUMP_API_KEY?.trim()
        ? "official_v1"
        : "public_frontend_v3",
    },
    timestamp: new Date().toISOString(),
  });
}
