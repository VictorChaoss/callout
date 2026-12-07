import { Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { loadVaultAuthority } from "./connection";

export const PUMP_PROGRAM_ID = new PublicKey(
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P"
);

export interface AtomicDevLaunchInput {
  devWallet: string;
  mintKeypair: Keypair;
  metadataUri: string;
  name: string;
  ticker: string;
  initialBuySol: number;
}

export interface AtomicDevLaunchResult {
  mint: string;
  vaultAddress: string;
  metadataUri: string;
  txBase64: string;
}

/**
 * Builds an ATOMIC single-transaction Pump.fun `create` (+ optional `buy`)
 * where:
 *  - The dev's own Phantom wallet is the fee payer, signer, and initial buyer
 *    (ZERO pre-transfer to Escrow Vault; $0 lost if Solana drops the tx!)
 *  - The on-chain `creator` pubkey inside the Pump.fun `create` instruction
 *    AND the `creator_vault` PDA in any bundled `buy` instruction are patched
 *    to our Protocol Escrow Vault (`391984zHozWvFkTvjZjy5qUYX6iRYqGARV6hQyRmhHU7`),
 *    permanently locking 100% of Pump.fun + PumpSwap creator fees to the Vault!
 *  - Server partially signs with `mintKeypair` only, returning base64 tx for Phantom.
 */
export async function buildAtomicDevLaunchTx(
  input: AtomicDevLaunchInput
): Promise<AtomicDevLaunchResult> {
  const vault = loadVaultAuthority();
  if (!vault) {
    throw new Error("Protocol Escrow Vault is not configured on server");
  }

  const devPubkey = new PublicKey(input.devWallet);
  const vaultPubkey = vault.publicKey;
  const vaultAddress = vaultPubkey.toBase58();
  const mint = input.mintKeypair.publicKey.toBase58();
  const buyAmount = Math.max(0, Number(input.initialBuySol || 0));

  // 1. Ask PumpPortal to build the latest 2026 Pump.fun create (+ optional buy) tx
  const txRes = await fetch("https://pumpportal.fun/api/trade-local", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicKey: input.devWallet,
      action: "create",
      tokenMetadata: {
        name: input.name.trim(),
        symbol: input.ticker.trim().toUpperCase(),
        uri: input.metadataUri,
      },
      mint,
      denominatedInSol: "true",
      amount: buyAmount,
      slippage: 15,
      priorityFee: 0.008,
      pool: "pump",
    }),
  });

  if (!txRes.ok) {
    const errText = await txRes.text().catch(() => "");
    throw new Error(`PumpPortal create build failed (${txRes.status}): ${errText}`);
  }

  const txBytes = new Uint8Array(await txRes.arrayBuffer());
  const tx = VersionedTransaction.deserialize(txBytes);

  // 2. Patch `creator` pubkey inside Pump.fun create instruction data -> Escrow Vault
  const devBytes = devPubkey.toBuffer();
  const vaultBytes = vaultPubkey.toBuffer();
  const keys = tx.message.staticAccountKeys;

  let patchedCreator = false;
  for (const ix of tx.message.compiledInstructions) {
    const progKey = keys[ix.programIdIndex];
    if (progKey && progKey.equals(PUMP_PROGRAM_ID)) {
      const dataBuf = Buffer.from(ix.data);
      const offset = dataBuf.indexOf(devBytes);
      if (offset !== -1) {
        vaultBytes.copy(dataBuf, offset);
        ix.data = new Uint8Array(dataBuf);
        patchedCreator = true;
      }
    }
  }

  if (!patchedCreator) {
    throw new Error(
      "Could not lock Escrow Vault as creator in Pump.fun create instruction."
    );
  }

  // 3. Patch `creator_vault` PDA in staticAccountKeys (used when initialBuySol > 0)
  const [devCreatorVault] = PublicKey.findProgramAddressSync(
    [Buffer.from("creator-vault"), devBytes],
    PUMP_PROGRAM_ID
  );
  const [escrowCreatorVault] = PublicKey.findProgramAddressSync(
    [Buffer.from("creator-vault"), vaultBytes],
    PUMP_PROGRAM_ID
  );

  for (let i = 0; i < keys.length; i++) {
    if (keys[i].equals(devCreatorVault)) {
      keys[i] = escrowCreatorVault;
    }
  }

  // 4. Partially sign with mintKeypair on server; dev's Phantom wallet signs slot [0]
  tx.sign([input.mintKeypair]);

  const txBase64 = Buffer.from(tx.serialize()).toString("base64");
  return {
    mint,
    vaultAddress,
    metadataUri: input.metadataUri,
    txBase64,
  };
}
