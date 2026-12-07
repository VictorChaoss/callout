import { Keypair, LAMPORTS_PER_SOL, VersionedTransaction } from "@solana/web3.js";
import { getSolanaConnection, loadVaultAuthority } from "./connection";

export const DEPLOY_FEE_SOL = 0.025; // Covers Pump.fun mint rent + tx priority fee

export interface VaultDeployInput {
  mintKeypair: Keypair;
  metadataUri: string;
  creatorWallet: string;
  fundingSignature: string;
  name: string;
  ticker: string;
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

  return receivedLamports >= Math.floor((DEPLOY_FEE_SOL - 0.002) * LAMPORTS_PER_SOL);
}

/**
 * Deploys a coin natively on Pump.fun WITH THE PROTOCOL ESCROW VAULT AS CREATOR.
 * Uses our own hosted metadataUri (https://www.calloutpad.xyz/api/metadata/<mint>)
 * since Pump.fun deprecated external calls to pump.fun/api/ipfs.
 */
export async function deployCoinWithVaultAsCreator(
  input: VaultDeployInput
): Promise<VaultDeployResult> {
  const vault = loadVaultAuthority();
  if (!vault) {
    throw new Error("Protocol Escrow Vault is not configured on server");
  }

  const vaultAddress = vault.publicKey.toBase58();
  const mint = input.mintKeypair.publicKey.toBase58();

  // 1. Verify dev paid the 0.025 SOL deploy rent to the Escrow Vault
  const funded = await verifyLaunchFundingTx(input.fundingSignature, vaultAddress);
  if (!funded) {
    throw new Error(
      "Deploy funding transaction not confirmed or insufficient SOL sent to Escrow Vault"
    );
  }

  // 2. Build Pump.fun `create` transaction with VAULT as publicKey (on-chain creator!)
  const txRes = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: vaultAddress,
      action: "create",
      tokenMetadata: {
        name: input.name.trim(),
        symbol: input.ticker.trim().toUpperCase(),
        uri: input.metadataUri,
      },
      mint,
      denominatedInSol: "true",
      amount: 0,
      slippage: 10,
      priorityFee: 0.008,
      pool: "pump",
    }),
  });

  if (!txRes.ok) {
    const errText = await txRes.text().catch(() => "");
    throw new Error(`PumpPortal create build failed (${txRes.status}): ${errText}`);
  }

  // 3. Sign with [vault, mintKeypair] and broadcast to Helius Mainnet
  const txBytes = new Uint8Array(await txRes.arrayBuffer());
  const tx = VersionedTransaction.deserialize(txBytes);
  tx.sign([vault, input.mintKeypair]);

  const connection = getSolanaConnection();
  const rawTx = tx.serialize();
  const createSignature = await connection.sendRawTransaction(rawTx, {
    skipPreflight: false,
    maxRetries: 5,
  });

  // Poll via HTTP getSignatureStatuses AND re-broadcast every 2.5s (Solana best practice)
  const deadline = Date.now() + 45_000;
  let lastBroadcast = Date.now();
  let confirmed = false;
  while (Date.now() < deadline) {
    const { value } = await connection.getSignatureStatuses([createSignature], {
      searchTransactionHistory: true,
    });
    const status = value[0];
    if (status?.err) {
      throw new Error(`On-chain create failed: ${JSON.stringify(status.err)}`);
    }
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      confirmed = true;
      break;
    }
    if (Date.now() - lastBroadcast >= 2500) {
      connection
        .sendRawTransaction(rawTx, { skipPreflight: true, maxRetries: 0 })
        .catch(() => {});
      lastBroadcast = Date.now();
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!confirmed) {
    throw new Error(
      `Pump.fun create tx still pending (${createSignature}). Check Solscan.`
    );
  }

  return {
    mint,
    vaultAddress,
    createSignature,
    metadataUri: input.metadataUri,
  };
}
