import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'fs';

async function main() {
  const server = new StellarSdk.SorobanRpc.Server("https://soroban-testnet.stellar.org");
  const networkPassphrase = StellarSdk.Networks.TESTNET;
  
  const deployerSecret = "SAIV2DSXPPR3SSUHNMZGCDN3GHNKLFHE62R2WFHOXBFH7MGOOOHQHIYX";
  const deployerKeypair = StellarSdk.Keypair.fromSecret(deployerSecret);
  
  const account = await server.getAccount(deployerKeypair.publicKey());
  
  const contract = new StellarSdk.Contract("CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO");
  
  const proof = new Uint8Array(256);
  const publicInputs = new Uint8Array(192);
  
  let tx = new StellarSdk.TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase,
  })
    .addOperation(contract.call(
      "verify_and_transfer",
      StellarSdk.xdr.ScVal.scvBytes(proof),
      StellarSdk.xdr.ScVal.scvBytes(publicInputs),
      StellarSdk.nativeToScVal(deployerKeypair.publicKey(), { type: "address" }),
      StellarSdk.nativeToScVal(1, { type: "u32" })
    ))
    .setTimeout(30)
    .build();

  console.log("Simulating...");
  const simulation = await server.simulateTransaction(tx);
  
  if (StellarSdk.SorobanRpc.Api.isSimulationError(simulation)) {
    console.error("Simulation Error:", simulation.error);
    return;
  }
  
  console.log("Assembling...");
  tx = StellarSdk.SorobanRpc.assembleTransaction(tx, networkPassphrase, simulation).build();
  
  tx.sign(deployerKeypair);
  
  console.log("Sending...");
  const response = await server.sendTransaction(tx);
  
  console.log("Response:", response);
}

main().catch(console.error);
