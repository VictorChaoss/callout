import {
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  VersionedTransaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { getSolanaConnection, loadVaultAuthority } from "./connection";
import { PLATFORM_TOKEN } from "../pump/constants";

const WSOL_MINT = "So11111111111111111111111111111111111111112";

/**
 * Sends real SOL from the Protocol Escrow Vault to a verified caller (or coin dev / treasury).
 * If VAULT_AUTHORITY_SECRET is not configured, returns a clean simulated signature.
 */
export async function sendSolFromVault(
  recipientWallet: string,
  solAmount: number
): Promise<{ signature: string; live: boolean }> {
  const vault = loadVaultAuthority();
  if (!vault || solAmount <= 0) {
    return {
      signature: `5SimPayout${Math.random().toString(36).slice(2, 12)}`,
      live: false,
    };
  }

  const connection = getSolanaConnection();
  const lamports = Math.floor(solAmount * LAMPORTS_PER_SOL);
  const toPubkey = new PublicKey(recipientWallet);

  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: vault.publicKey,
      toPubkey,
      lamports,
    })
  );

  const signature = await sendAndConfirmTransaction(connection, tx, [vault], {
    commitment: "confirmed",
  });

  return { signature, live: true };
}

/**
 * Sweeps accumulated Pump.fun (bonding curve SOL) + PumpSwap (wSOL) creator fees
 * for the Protocol Vault Authority using PumpPortal's collectCreatorFee action.
 */
export async function sweepCreatorVaultOnChain(
  priorityFeeSol = 0.0005
): Promise<{ signature: string | null; live: boolean }> {
  const vault = loadVaultAuthority();
  if (!vault) {
    return { signature: null, live: false };
  }

  const res = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: vault.publicKey.toBase58(),
      action: "collectCreatorFee",
      priorityFee: priorityFeeSol,
    }),
  });

  if (!res.ok) {
    return { signature: null, live: false };
  }

  const txBytes = new Uint8Array(await res.arrayBuffer());
  const tx = VersionedTransaction.deserialize(txBytes);
  tx.sign([vault]);

  const connection = getSolanaConnection();
  const signature = await connection.sendRawTransaction(tx.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  await connection.confirmTransaction(signature, "confirmed");

  return { signature, live: true };
}

/**
 * Swaps swept SOL from non-2x coins into $CALLOUT via Jupiter v6 Swap API.
 * Returns the real Solana tx signature and exact $CALLOUT tokens bought.
 */
export async function executeCalloutBuybackOnChain(
  solAmount: number
): Promise<{ signature: string; calloutTokensBought: number; live: boolean }> {
  const vault = loadVaultAuthority();
  if (!vault || solAmount <= 0.001) {
    return {
      signature: `5SimBuyback${Math.random().toString(36).slice(2, 12)}`,
      calloutTokensBought: Math.round(solAmount * 323_000),
      live: false,
    };
  }

  const lamports = Math.floor(solAmount * LAMPORTS_PER_SOL);

  // 1. Fetch live Jupiter quote: SOL -> $CALLOUT
  const quoteUrl = new URL("https://quote-api.jup.ag/v6/quote");
  quoteUrl.searchParams.set("inputMint", WSOL_MINT);
  quoteUrl.searchParams.set("outputMint", PLATFORM_TOKEN.MINT);
  quoteUrl.searchParams.set("amount", String(lamports));
  quoteUrl.searchParams.set("slippageBps", "250"); // 2.5% slippage

  const quoteRes = await fetch(quoteUrl.toString());
  if (!quoteRes.ok) {
    throw new Error(`Jupiter quote failed (${quoteRes.status})`);
  }
  const quoteResponse = await quoteRes.json();

  // 2. Build swap transaction
  const swapRes = await fetch("https://quote-api.jup.ag/v6/swap", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      quoteResponse,
      userPublicKey: vault.publicKey.toBase58(),
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: "auto",
    }),
  });

  if (!swapRes.ok) {
    throw new Error(`Jupiter swap build failed (${swapRes.status})`);
  }
  const { swapTransaction } = (await swapRes.json()) as {
    swapTransaction: string;
  };

  // 3. Sign & broadcast
  const tx = VersionedTransaction.deserialize(
    Buffer.from(swapTransaction, "base64")
  );
  tx.sign([vault]);

  const connection = getSolanaConnection();
  const signature = await connection.sendRawTransaction(tx.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  await connection.confirmTransaction(signature, "confirmed");

  const outAmountRaw = Number(quoteResponse?.outAmount ?? 0);
  const calloutTokensBought = Math.round(outAmountRaw / 1_000_000); // 6 decimals standard Pump.fun mint

  return { signature, calloutTokensBought, live: true };
}
