import { Keypair, LAMPORTS_PER_SOL, VersionedTransaction } from "@solana/web3.js";
import { uploadToPumpIpfs } from "./ipfs";
import { getSolanaConnection, loadVaultAuthority } from "./connection";

export const DEPLOY_FEE_SOL = 0.025; // Covers Pump.fun mint rent + tx priority fee

export interface VaultDeployInput {
  creatorWallet: string;
  fundingSignature: string;
  name: string;
  ticker: string;
  description: string;
  imageBase64OrUrl?: string;
  liquidityPair: "SOL" | "USDC" | "CUSTOM";
  customQuoteMint?: string;
  twitter?: string;
  telegram?: string;
  website?: string;
}

export interface VaultDeployResult {
  mint: string;
  vaultAddress: string;
  createSignature: string;
  metadataUri: string;
}

/**
 * Verifies that `fundingSignature` actually transferred >= DEPLOY_FEE_SOL
 * into our Protocol Escrow Vault before the Vault signs & pays for Pump.fun create.
 */
export async function verifyLaunchFundingTx(
  fundingSignature: string,
  vaultAddress: string
): Promise<boolean> {
  const connection = getSolanaConnection();
  const tx = await connection.getParsedTransaction(fundingSignature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 0,
  });

  if (!tx || tx.meta?.err) return false;

  const keys = tx.transaction.message.accountKeys;
  const vaultIdx = keys.findIndex((k) => k.pubkey.toBase58() === vaultAddress);
  if (vaultIdx === -1) return false;

  const pre = tx.meta?.preBalances?.[vaultIdx] ?? 0;
  const post = tx.meta?.postBalances?.[vaultIdx] ?? 0;
  const receivedLamports = post - pre;

  // Allow tiny tolerance (0.023 SOL min) for rounding
  return receivedLamports >= Math.floor((DEPLOY_FEE_SOL - 0.002) * LAMPORTS_PER_SOL);
}

/**
 * Deploys a coin natively on Pump.fun WITH THE PROTOCOL ESCROW VAULT AS CREATOR.
 * Because the Vault is the on-chain Pump.fun creator, 100% of bonding curve + PumpSwap
 * creator fees accrue directly into the Escrow Vault so devs can never divert caller fees.
 */
export async function deployCoinWithVaultAsCreator(
  input: VaultDeployInput
): Promise<VaultDeployResult> {
  const vault = loadVaultAuthority();
  if (!vault) {
    throw new Error("Protocol Escrow Vault is not configured on server");
  }

  const vaultAddress = vault.publicKey.toBase58();

  // 1. Verify dev paid the 0.025 SOL deploy rent to the Escrow Vault
  const funded = await verifyLaunchFundingTx(input.fundingSignature, vaultAddress);
  if (!funded) {
    throw new Error(
      "Deploy funding transaction not confirmed or insufficient SOL sent to Escrow Vault"
    );
  }

  // 2. Upload metadata + image to Pump.fun IPFS
  const { metadataUri } = await uploadToPumpIpfs({
    name: input.name,
    symbol: input.ticker,
    description: input.description,
    imageBase64OrUrl: input.imageBase64OrUrl,
    twitter: input.twitter,
    telegram: input.telegram,
    website: input.website,
  });

  // 3. Build Pump.fun `create` transaction with VAULT as publicKey (on-chain creator!)
  const mintKeypair = Keypair.generate();
  const mint = mintKeypair.publicKey.toBase58();

  const txRes = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: vaultAddress,
      action: "create",
      tokenMetadata: {
        name: input.name.trim(),
        symbol: input.ticker.trim().toUpperCase(),
        uri: metadataUri,
      },
      mint,
      denominatedInSol: "true",
      amount: 0, // Dev buys directly from their own wallet if desired so tokens land in their Phantom
      slippage: 10,
      priorityFee: 0.002,
      pool: "pump",
    }),
  });

  if (!txRes.ok) {
    const errText = await txRes.text().catch(() => "");
    throw new Error(`PumpPortal create build failed (${txRes.status}): ${errText}`);
  }

  // 4. Sign with [vault, mintKeypair] and broadcast to Helius Mainnet
  const txBytes = new Uint8Array(await txRes.arrayBuffer());
  const tx = VersionedTransaction.deserialize(txBytes);
  tx.sign([vault, mintKeypair]);

  const connection = getSolanaConnection();
  const createSignature = await connection.sendRawTransaction(tx.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  await connection.confirmTransaction(createSignature, "confirmed");

  return {
    mint,
    vaultAddress,
    createSignature,
    metadataUri,
  };
}
