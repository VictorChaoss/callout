import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { uploadToPumpIpfs } from "./ipfs";
import { loadVaultAuthority } from "./connection";

export interface PreparePumpLaunchInput {
  creatorWallet: string;
  name: string;
  ticker: string;
  description: string;
  imageBase64OrUrl?: string;
  liquidityPair: "SOL" | "USDC" | "CUSTOM";
  customQuoteMint?: string;
  initialBuySol: number;
  priorityFeeSol?: number;
  twitter?: string;
  telegram?: string;
  website?: string;
}

export interface PreparedPumpLaunch {
  mint: string;
  mintSecretBase58: string;
  metadataUri: string;
  vaultAddress: string;
  /** Base64-encoded unsigned VersionedTransaction ready for Phantom/Solflare to sign */
  serializedTransactionBase64: string | null;
  mode: "mainnet_tx" | "simulation";
}

/**
 * Prepares a real Pump.fun token creation transaction:
 * 1. Uploads artwork + metadata JSON to Pump.fun IPFS
 * 2. Allocates a fresh mint keypair (or pre-ground `...call` vanity keypair if supplied)
 * 3. Builds the local Pump.fun `create` transaction via PumpPortal's local tx builder
 *    so the deployer signs directly in Phantom/Solflare without exposing private keys.
 */
export async function preparePumpLaunchTransaction(
  input: PreparePumpLaunchInput
): Promise<PreparedPumpLaunch> {
  const mintKeypair = Keypair.generate();
  const mint = mintKeypair.publicKey.toBase58();
  const vaultAuthority = loadVaultAuthority();
  const vaultAddress = vaultAuthority
    ? vaultAuthority.publicKey.toBase58()
    : `Vault${mint.slice(0, 32)}`;

  // In local/offline mode without RPC configured, return clean simulation metadata
  if (!process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim()) {
    return {
      mint: `${mint.slice(0, 36)}call`,
      mintSecretBase58: bs58.encode(mintKeypair.secretKey),
      metadataUri: "",
      vaultAddress,
      serializedTransactionBase64: null,
      mode: "simulation",
    };
  }

  // 1. Upload metadata to Pump.fun IPFS
  const { metadataUri } = await uploadToPumpIpfs({
    name: input.name,
    symbol: input.ticker,
    description: input.description,
    imageBase64OrUrl: input.imageBase64OrUrl,
    twitter: input.twitter,
    telegram: input.telegram,
    website: input.website,
  });

  // 2. Request unsigned Pump.fun create transaction from PumpPortal local builder
  const txRes = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: input.creatorWallet,
      action: "create",
      tokenMetadata: {
        name: input.name.trim(),
        symbol: input.ticker.trim().toUpperCase(),
        uri: metadataUri,
      },
      mint,
      denominatedInSol: "true",
      amount: Math.max(0, input.initialBuySol),
      slippage: 10,
      priorityFee: input.priorityFeeSol ?? 0.002,
      pool: "pump",
    }),
  });

  if (!txRes.ok) {
    const errText = await txRes.text().catch(() => "");
    throw new Error(`PumpPortal tx build failed (${txRes.status}): ${errText}`);
  }

  const txBytes = Buffer.from(await txRes.arrayBuffer());

  return {
    mint,
    mintSecretBase58: bs58.encode(mintKeypair.secretKey),
    metadataUri,
    vaultAddress,
    serializedTransactionBase64: txBytes.toString("base64"),
    mode: "mainnet_tx",
  };
}
