#!/usr/bin/env node
/**
 * register_corridors.mjs
 *
 * Calls add_corridor on the deployed zkRemit contract to register corridors 4–10.
 * Run this once after the initial deployment to unlock all corridors in the frontend.
 *
 * Usage:
 *   node scripts/register_corridors.mjs
 *
 * Prerequisites:
 *   - VITE_DEPLOYER_SECRET in frontend/.env
 *   - VITE_VERIFIER_CONTRACT_ID in frontend/.env
 */

import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Parse .env manually (no dotenv dependency needed)
const envPath = resolve(__dirname, '../frontend/.env');
const envVars = {};
try {
  readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && v.length) envVars[k.trim()] = v.join('=').trim();
  });
} catch { /* .env not found */ }

const CONTRACT_ID   = envVars.VITE_VERIFIER_CONTRACT_ID || 'CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO';
const DEPLOYER_SECRET = envVars.VITE_DEPLOYER_SECRET;
const SOROBAN_RPC   = 'https://soroban-testnet.stellar.org';

if (!DEPLOYER_SECRET) {
  console.error('❌ VITE_DEPLOYER_SECRET not set in frontend/.env');
  process.exit(1);
}

// Corridors to register (must match frontend CORRIDORS array exactly)
const NEW_CORRIDORS = [
  { id: 4,  min: 50n,   max: 20000n  },  // UK → Nigeria
  { id: 5,  min: 100n,  max: 150000n },  // UAE → India
  { id: 6,  min: 10n,   max: 5000n   },  // US → El Salvador
  { id: 7,  min: 20n,   max: 10000n  },  // Australia → Indonesia
  { id: 8,  min: 1000n, max: 500000n },  // Japan → Philippines
  { id: 9,  min: 50n,   max: 10000n  },  // Germany → Turkey
  { id: 10, min: 50n,   max: 20000n  },  // Canada → India
];

async function callAddCorridor(StellarSdk, server, keypair, id, min, max) {
  const account = await server.getAccount(keypair.publicKey());
  const contract = new StellarSdk.Contract(CONTRACT_ID);

  let tx = new StellarSdk.TransactionBuilder(account, {
    fee: '100000',
    networkPassphrase: StellarSdk.Networks.TESTNET,
  })
    .addOperation(contract.call(
      'add_corridor',
      StellarSdk.nativeToScVal(id,  { type: 'u32' }),
      StellarSdk.nativeToScVal(Number(min),  { type: 'u64' }),
      StellarSdk.nativeToScVal(Number(max), { type: 'u64' }),
    ))
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (StellarSdk.rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed for corridor ${id}: ${sim.error}`);
  }

  const built = StellarSdk.rpc.assembleTransaction(tx, sim).build();
  built.sign(keypair);

  const result = await server.sendTransaction(built);
  if (result.status === 'ERROR') throw new Error(`Send failed for corridor ${id}`);

  // Poll
  let get = await server.getTransaction(result.hash);
  let attempts = 0;
  while (get.status === StellarSdk.rpc.Api.GetTransactionStatus.NOT_FOUND && attempts < 15) {
    await new Promise(r => setTimeout(r, 2000));
    get = await server.getTransaction(result.hash);
    attempts++;
  }
  if (get.status === StellarSdk.rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error(`Transaction failed for corridor ${id}`);
  }
  return result.hash;
}

async function main() {
  const sdkPath = resolve(__dirname, '../frontend/node_modules/@stellar/stellar-sdk');
  const StellarSdk = await import(sdkPath + '/lib/index.js').catch(() => import(sdkPath));

  const server = new StellarSdk.rpc.Server(SOROBAN_RPC);
  const keypair = StellarSdk.Keypair.fromSecret(DEPLOYER_SECRET);
  console.log('📋 Deployer:', keypair.publicKey());
  console.log('📋 Contract:', CONTRACT_ID);
  console.log('');

  for (const { id, min, max } of NEW_CORRIDORS) {
    try {
      process.stdout.write(`  Adding corridor ${id} (min=${min}, max=${max})... `);
      const hash = await callAddCorridor(StellarSdk, server, keypair, id, min, max);
      console.log(`✅ ${hash.substring(0, 12)}...`);
    } catch (e) {
      console.log(`❌ ${e.message}`);
    }
  }

  console.log('\n🎉 Done. Update CORRIDORS active:true in Dashboard.tsx for each registered corridor.');
}

main().catch(e => { console.error(e); process.exit(1); });
