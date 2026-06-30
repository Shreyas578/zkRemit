#!/usr/bin/env node
/**
 * deploy_contract.mjs
 *
 * Deploys (or re-deploys) the zkRemit Soroban smart contract with the real VK.
 *
 * Prerequisites:
 *   1. Run: node scripts/generate_vk.mjs   (generates circuits/zkremit/target/vk)
 *   2. Build the contract: cargo build --target wasm32-unknown-unknown --release
 *      (produces contracts/zkremit/target/wasm32-unknown-unknown/release/zkremit.wasm)
 *   3. Set VITE_DEPLOYER_SECRET in frontend/.env
 *
 * Usage:
 *   node scripts/deploy_contract.mjs
 *
 * The script will output the new CONTRACT_ID — update VITE_VERIFIER_CONTRACT_ID
 * in frontend/.env with that value.
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import * as dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Load .env from frontend
dotenv.config({ path: resolve(__dirname, '../frontend/.env') });

const VK_PATH   = resolve(__dirname, '../circuits/zkremit/target/vk');
const WASM_PATH = resolve(__dirname, '../contracts/zkremit/target/wasm32-unknown-unknown/release/zkremit.wasm');
const SOROBAN_RPC = 'https://soroban-testnet.stellar.org';

async function main() {
  // Validate inputs
  if (!existsSync(VK_PATH)) {
    console.error('❌ VK not found at', VK_PATH);
    console.error('   Run: node scripts/generate_vk.mjs first');
    process.exit(1);
  }

  if (!existsSync(WASM_PATH)) {
    console.error('❌ Contract WASM not found at', WASM_PATH);
    console.error('   Run: cargo build --target wasm32-unknown-unknown --release --manifest-path contracts/zkremit/Cargo.toml');
    process.exit(1);
  }

  const deployerSecret = process.env.VITE_DEPLOYER_SECRET;
  if (!deployerSecret) {
    console.error('❌ VITE_DEPLOYER_SECRET not set in frontend/.env');
    process.exit(1);
  }

  // Import Stellar SDK from frontend node_modules
  const sdkPath = resolve(__dirname, '../frontend/node_modules/@stellar/stellar-sdk');
  const StellarSdk = await import(sdkPath + '/lib/index.js').catch(() =>
    import(sdkPath)
  );

  const keypair = StellarSdk.Keypair.fromSecret(deployerSecret);
  console.log('📋 Deployer:', keypair.publicKey());

  const vkBytes = readFileSync(VK_PATH);
  console.log('📖 VK loaded:', vkBytes.length, 'bytes');
  console.log('   VK hash prefix: 0x' + vkBytes.slice(0, 8).toString('hex') + '...');

  const wasmBytes = readFileSync(WASM_PATH);
  console.log('📦 WASM loaded:', wasmBytes.length, 'bytes');

  const server = new StellarSdk.rpc.Server(SOROBAN_RPC);
  const networkPassphrase = StellarSdk.Networks.TESTNET;

  // ── 1. Upload WASM ──────────────────────────────────────────────────────────
  console.log('\n⬆️  Uploading contract WASM...');
  const account = await server.getAccount(keypair.publicKey());

  let uploadTx = new StellarSdk.TransactionBuilder(account, {
    fee: '1000000',
    networkPassphrase,
  })
    .addOperation(
      StellarSdk.Operation.uploadContractWasm({ wasm: wasmBytes })
    )
    .setTimeout(60)
    .build();

  const uploadSim = await server.simulateTransaction(uploadTx);
  if (StellarSdk.rpc.Api.isSimulationError(uploadSim)) {
    throw new Error('WASM upload simulation failed: ' + uploadSim.error);
  }

  const uploadAssembled = StellarSdk.rpc.assembleTransaction(uploadTx, uploadSim).build();
  uploadAssembled.sign(keypair);

  const uploadResult = await server.sendTransaction(uploadAssembled);
  const wasmHash = await pollTransaction(server, uploadResult.hash, StellarSdk);
  console.log('✅ WASM uploaded, hash:', wasmHash);

  // ── 2. Deploy contract with VK ──────────────────────────────────────────────
  console.log('\n🚀 Deploying contract with real VK...');
  const account2 = await server.getAccount(keypair.publicKey());

  // The constructor takes vk_bytes: Bytes
  const vkScVal = StellarSdk.xdr.ScVal.scvBytes(vkBytes);

  let deployTx = new StellarSdk.TransactionBuilder(account2, {
    fee: '1000000',
    networkPassphrase,
  })
    .addOperation(
      StellarSdk.Operation.createCustomContract({
        wasmHash: Buffer.from(wasmHash, 'hex'),
        address: StellarSdk.Address.fromString(keypair.publicKey()),
        constructorArgs: [vkScVal],
      })
    )
    .setTimeout(60)
    .build();

  const deploySim = await server.simulateTransaction(deployTx);
  if (StellarSdk.rpc.Api.isSimulationError(deploySim)) {
    throw new Error('Deploy simulation failed: ' + deploySim.error);
  }

  const deployAssembled = StellarSdk.rpc.assembleTransaction(deployTx, deploySim).build();
  deployAssembled.sign(keypair);

  const deployResult = await server.sendTransaction(deployAssembled);
  const contractId = await pollDeployTransaction(server, deployResult.hash, StellarSdk);

  console.log('\n🎉 Contract deployed!');
  console.log('   Contract ID:', contractId);
  console.log('\n📝 Update frontend/.env:');
  console.log('   VITE_VERIFIER_CONTRACT_ID=' + contractId);
  console.log('\n🔍 View on Stellar Expert:');
  console.log('   https://stellar.expert/explorer/testnet/contract/' + contractId);
}

async function pollTransaction(server, hash, StellarSdk) {
  let result = await server.getTransaction(hash);
  let attempts = 0;
  while (result.status === StellarSdk.rpc.Api.GetTransactionStatus.NOT_FOUND && attempts < 30) {
    await new Promise(r => setTimeout(r, 2000));
    result = await server.getTransaction(hash);
    attempts++;
  }
  if (result.status === StellarSdk.rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error('Transaction failed: ' + JSON.stringify(result));
  }
  // Return WASM hash from result meta
  const wasmHashBytes = result.resultMetaXdr?.v3()?.sorobanMeta()?.returnValue()?.bytes();
  return wasmHashBytes ? Buffer.from(wasmHashBytes).toString('hex') : hash;
}

async function pollDeployTransaction(server, hash, StellarSdk) {
  let result = await server.getTransaction(hash);
  let attempts = 0;
  while (result.status === StellarSdk.rpc.Api.GetTransactionStatus.NOT_FOUND && attempts < 30) {
    await new Promise(r => setTimeout(r, 2000));
    result = await server.getTransaction(hash);
    attempts++;
  }
  if (result.status === StellarSdk.rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error('Deploy transaction failed: ' + JSON.stringify(result));
  }
  // Extract contract address from return value
  const returnVal = result.resultMetaXdr?.v3()?.sorobanMeta()?.returnValue();
  const addrBytes = returnVal?.address()?.contractId();
  if (addrBytes) {
    return StellarSdk.StrKey.encodeContract(Buffer.from(addrBytes));
  }
  return '(check Stellar Expert for contract ID)';
}

main().catch(err => {
  console.error('❌ Error:', err.message || err);
  process.exit(1);
});
