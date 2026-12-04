import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";

let cachedConnection: Connection | null = null;

export function getSolanaConnection(): Connection {
  if (!cachedConnection) {
    const rpcUrl =
      process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
      "https://api.mainnet-beta.solana.com";
    cachedConnection = new Connection(rpcUrl, "confirmed");
  }
  return cachedConnection;
}

/**
 * Loads the Protocol Escrow / Vault Authority Keypair from VAULT_AUTHORITY_SECRET.
 * Accepts either a base58-encoded secret key or a JSON byte array string.
 * Returns null if not configured (safe local/demo mode).
 */
export function loadVaultAuthority(): Keypair | null {
  const raw = process.env.VAULT_AUTHORITY_SECRET?.trim();
  if (!raw) return null;

  try {
    if (raw.startsWith("[")) {
      const bytes = Uint8Array.from(JSON.parse(raw) as number[]);
      return Keypair.fromSecretKey(bytes);
    }
    const bytes = bs58.decode(raw);
    return Keypair.fromSecretKey(bytes);
  } catch (err) {
    console.error("[solana] Failed to parse VAULT_AUTHORITY_SECRET:", err);
    return null;
  }
}

/**
 * Verifies an off-chain Ed25519 message signature from Phantom/Solflare
 * to prove caller wallet ownership before releasing SOL from the escrow vault.
 */
export function verifyWalletSignature(params: {
  walletAddress: string;
  message: string;
  signatureBase58: string;
}): boolean {
  try {
    const pubkeyBytes = new PublicKey(params.walletAddress).toBytes();
    const messageBytes = new TextEncoder().encode(params.message);
    const sigBytes = bs58.decode(params.signatureBase58);
    return nacl.sign.detached.verify(messageBytes, sigBytes, pubkeyBytes);
  } catch {
    return false;
  }
}
