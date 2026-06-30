import * as StellarSdk from '@stellar/stellar-sdk';

const CONTRACT_ID = import.meta.env.VITE_VERIFIER_CONTRACT_ID || "CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO";
const SOROBAN_RPC = "https://soroban-testnet.stellar.org";

export async function submitTransfer(
  proof: Uint8Array,
  publicInputs: Uint8Array,
  recipient: string,
  corridorId: number,
  _walletAddress: string
): Promise<{ txHash: string }> {
  try {
    // Use the Soroban RPC server — NOT Horizon.
    // Soroban contract calls require simulate → assemble → send flow.
    const server = new StellarSdk.rpc.Server(SOROBAN_RPC);
    const networkPassphrase = StellarSdk.Networks.TESTNET;

    const deployerSecret = import.meta.env.VITE_DEPLOYER_SECRET;
    if (!deployerSecret) {
      throw new Error("VITE_DEPLOYER_SECRET missing from .env — cannot sign MVP transaction.");
    }

    const keypair = StellarSdk.Keypair.fromSecret(deployerSecret);
    console.log("Loading account:", keypair.publicKey());

    // ── 1. Load account from Soroban RPC ──
    const account = await server.getAccount(keypair.publicKey());

    // ── 2. Build the transaction ──
    const contract = new StellarSdk.Contract(CONTRACT_ID);

    // Validate recipient address
    let recipientAddr: string;
    try {
      StellarSdk.Keypair.fromPublicKey(recipient);
      recipientAddr = recipient;
    } catch {
      // Fall back to deployer's own address for demo if recipient is invalid
      recipientAddr = keypair.publicKey();
    }

    let tx = new StellarSdk.TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase,
    })
      .addOperation(
        contract.call(
          "verify_and_transfer",
          StellarSdk.xdr.ScVal.scvBytes(proof),
          StellarSdk.xdr.ScVal.scvBytes(publicInputs),
          StellarSdk.nativeToScVal(recipientAddr, { type: "address" }),
          StellarSdk.nativeToScVal(corridorId, { type: "u32" })
        )
      )
      .setTimeout(60)
      .build();

    // ── 3. Simulate to get resource estimates (Soroban requires this) ──
    console.log("Simulating transaction...");
    const simulation = await server.simulateTransaction(tx);

    if (StellarSdk.rpc.Api.isSimulationError(simulation)) {
      throw new Error(`Simulation failed: ${simulation.error}`);
    }

    // ── 4. Assemble (injects fee + resource limits from simulation) ──
    const assembled = StellarSdk.rpc.assembleTransaction(tx, simulation);
    const builtTx = assembled.build();

    // ── 5. Sign ──
    builtTx.sign(keypair);

    // ── 6. Submit via Soroban RPC (NOT horizon.submitTransaction) ──
    console.log("Submitting to Soroban RPC...");
    const sendResult = await server.sendTransaction(builtTx);

    if (sendResult.status === "ERROR") {
      const errCode = sendResult.errorResult?.result().switch().name;
      throw new Error(`Transaction submission failed: ${errCode || sendResult.status}`);
    }

    console.log("Transaction sent, hash:", sendResult.hash);

    // ── 7. Poll for confirmation ──
    let getResult = await server.getTransaction(sendResult.hash);
    let attempts = 0;
    while (getResult.status === StellarSdk.rpc.Api.GetTransactionStatus.NOT_FOUND && attempts < 20) {
      await new Promise(r => setTimeout(r, 1500));
      getResult = await server.getTransaction(sendResult.hash);
      attempts++;
    }

    if (getResult.status === StellarSdk.rpc.Api.GetTransactionStatus.FAILED) {
      const resultMeta = getResult.resultMetaXdr;
      throw new Error(`On-chain execution failed. Result: ${resultMeta?.toXDR('base64')?.substring(0, 100) || 'unknown'}`);
    }

    return { txHash: sendResult.hash };
  } catch (error) {
    console.error("Stellar submission failed:", error);
    throw error;
  }
}
