#!/usr/bin/env node
/**
 * generate_vk.mjs
 *
 * Generates the UltraHonk verification key for the zkRemit circuit
 * using @aztec/bb.js (already installed in the frontend).
 *
 * Usage:
 *   node generate_vk.mjs
 *
 * Outputs:
 *   circuits/zkremit/target/vk          — raw VK bytes (binary, for contract deployment)
 *   circuits/zkremit/target/vk.hex      — hex-encoded VK (for .env / copy-paste)
 *   frontend/public/circuits/vk.bin     — copy for frontend loading
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Paths
const CIRCUIT_JSON = resolve(__dirname, '../circuits/zkremit/target/zkremit.json');
const OUTPUT_DIR   = resolve(__dirname, '../circuits/zkremit/target');
const FRONTEND_CIRCUIT_DIR = resolve(__dirname, '../frontend/public/circuits');

async function main() {
  console.log('📖 Loading circuit artifact:', CIRCUIT_JSON);
  const circuit = JSON.parse(readFileSync(CIRCUIT_JSON, 'utf8'));

  // Dynamically import bb.js from the frontend's node_modules
  const bbPath = resolve(__dirname, '../frontend/node_modules/@aztec/bb.js');
  console.log('📦 Loading @aztec/bb.js from:', bbPath);
  const { Barretenberg, RawBuffer, UltraHonk } = await import(bbPath + '/dest/node/index.js').catch(() =>
    import(bbPath + '/dest/node-cjs/index.js')
  );

  console.log('⚙️  Initializing Barretenberg...');
  const api = await Barretenberg.new({ threads: 1 });

  try {
    // Decode the circuit bytecode (base64 in the JSON artifact)
    const bytecodeBase64 = circuit.bytecode;
    const bytecode = Buffer.from(bytecodeBase64, 'base64');

    console.log('🔑 Generating UltraHonk verification key...');
    const [_exact, vkBytes] = await api.acirGetHonkVerificationKey(
      { recursive: false, honkRecursion: false },
      new RawBuffer(bytecode),
    );

    const vkBuffer = Buffer.from(vkBytes);

    // Write raw binary VK
    const vkPath = resolve(OUTPUT_DIR, 'vk');
    writeFileSync(vkPath, vkBuffer);
    console.log('✅ VK binary written to:', vkPath, `(${vkBuffer.length} bytes)`);

    // Write hex for easy copy/paste
    const vkHex = vkBuffer.toString('hex');
    const vkHexPath = resolve(OUTPUT_DIR, 'vk.hex');
    writeFileSync(vkHexPath, vkHex);
    console.log('✅ VK hex written to:', vkHexPath);

    // Copy to frontend public dir for browser loading
    if (!existsSync(FRONTEND_CIRCUIT_DIR)) {
      mkdirSync(FRONTEND_CIRCUIT_DIR, { recursive: true });
    }
    const frontendVkPath = resolve(FRONTEND_CIRCUIT_DIR, 'vk.bin');
    writeFileSync(frontendVkPath, vkBuffer);
    console.log('✅ VK binary copied to frontend:', frontendVkPath);

    console.log('\n📋 VK Hash (first 8 bytes):', '0x' + vkHex.substring(0, 16) + '...');
    console.log('\n🚀 Next steps:');
    console.log('   1. Redeploy the contract with the real VK:');
    console.log('      node scripts/deploy_contract.mjs');
    console.log('   2. Update VITE_VERIFIER_CONTRACT_ID in frontend/.env');
  } finally {
    await api.destroy();
  }
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
