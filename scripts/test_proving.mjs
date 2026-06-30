import { Noir } from '../frontend/node_modules/@noir-lang/noir_js/lib/index.mjs';
import { UltraHonkBackend } from '../frontend/node_modules/@noir-lang/backend_barretenberg/lib/esm/index.js';
import { decompressWitnessStack, compressWitness } from '../frontend/node_modules/@noir-lang/acvm_js/nodejs/acvm_js.js';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const circuit = JSON.parse(readFileSync(resolve(ROOT, 'frontend/public/circuits/zkremit.json'), 'utf8'));

console.log("Noir version in circuit:", circuit.noir_version);
console.log("Bytecode length:", circuit.bytecode.length);

const noir = new Noir(circuit);
// backend_barretenberg 0.36.0 takes entire circuit object
const backend = new UltraHonkBackend(circuit, { threads: 1 });

const FIELD_MODULUS = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;

function customHash1(a) {
  return ((BigInt(a) + 137n) * 23n + BigInt(a) * BigInt(a)) % FIELD_MODULUS;
}
function customHash2(a, b) {
  return ((BigInt(a) + 137n) * (BigInt(b) + 23n) + BigInt(a) * BigInt(b)) % FIELD_MODULUS;
}
function toHex(val) {
  let hex = BigInt(val).toString(16);
  if (hex.length % 2 !== 0) hex = '0' + hex;
  return '0x' + hex;
}

const DEPTH = 10;
const LEAVES_COUNT = 1024;
let leaves = Array(LEAVES_COUNT).fill(0n);
for (let i = 0; i < LEAVES_COUNT; i++) leaves[i] = customHash1(BigInt(i));
let tree = [leaves];
for (let d = 0; d < DEPTH; d++) {
  const current = tree[d];
  const next = [];
  for (let i = 0; i < current.length; i += 2) {
    next.push(customHash2(current[i], i + 1 < current.length ? current[i + 1] : 0n));
  }
  tree.push(next);
}
const root = tree[DEPTH][0];

const leaf_index = 0;
const path = [];
let idx = leaf_index;
for (let d = 0; d < DEPTH; d++) {
  const siblingIdx = idx % 2 !== 0 ? idx - 1 : idx + 1;
  path.push(tree[d][siblingIdx] ?? 0n);
  idx = Math.floor(idx / 2);
}

const amount = 500n;
const nullifier_secret = 12345678901234567890n;
const nullifier_hash = customHash2(nullifier_secret, BigInt(leaf_index));
const amount_commitment = customHash2(amount, nullifier_secret);

const parsedInputs = {
  amount: toHex(amount),
  nullifier_secret: toHex(nullifier_secret),
  kyc_leaf_index: toHex(leaf_index),
  kyc_merkle_path: path.map(toHex),
  kyc_merkle_root: toHex(root),
  nullifier_hash: toHex(nullifier_hash),
  corridor_id: "0x01",
  corridor_min: "0x64",
  corridor_max: "0x2710",
  amount_commitment: toHex(amount_commitment),
};

console.log("Executing circuit...");
const execution = await noir.execute(parsedInputs);
console.log("Witness generated. Length:", execution.witness.length, "bytes");

console.log("Generating UltraHonk proof...");
try {
  // backend_barretenberg 0.36.0: accepts witness stack compressed bytes directly
  const proofData = await backend.generateProof(execution.witness);
  console.log("SUCCESS! Proof length:", proofData.proof.length, "bytes");
  console.log("Public inputs count:", proofData.publicInputs.length);
} catch (err) {
  console.error("FAIL:", err.message);
  
  // Try decompress/recompress approach
  try {
    console.log("Trying witness stack decompress + recompress...");
    const witnessStack = decompressWitnessStack(execution.witness);
    const mainMap = witnessStack[0].witness;
    const singleCompressed = compressWitness(mainMap);
    const proofData2 = await backend.generateProof(singleCompressed);
    console.log("SUCCESS with recompressed witness! Proof length:", proofData2.proof.length);
  } catch(err2) {
    console.error("ALSO FAILED:", err2.message);
  }
}
