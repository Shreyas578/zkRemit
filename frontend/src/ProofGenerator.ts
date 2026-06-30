import { getKycRoot, getMerkleProof, initKycTree } from './kycTree';
import { Noir } from '@noir-lang/noir_js';
import { UltraHonkBackend } from '@noir-lang/backend_barretenberg';
import { Barretenberg, Fr } from '@aztec/bb.js';
import { gzipSync } from 'fflate';

interface ProofInputs {
  amount: bigint;
  nullifierSecret: bigint;
  corridorId: number;
  corridorMin: bigint;
  corridorMax: bigint;
  leafIndex: number;
}

function bigintToHex(val: bigint | number): string {
  let hex = BigInt(val).toString(16);
  if (hex.length % 2 !== 0) hex = '0' + hex;
  return `0x${hex}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Compute pedersen_hash([a, b]) using the same hash as the Noir circuit.
 * Fr.toString() returns '0x<hex>' — pass directly to BigInt, then format as 0x-prefixed 64-char hex string.
 */
async function pedersenHashTwo(api: Barretenberg, a: bigint, b: bigint): Promise<string> {
  const result = await api.pedersenHash([new Fr(a), new Fr(b)], 0);
  // Fr.toString() → '0x<hexString>' — already correct for BigInt conversion
  const val = BigInt(result.toString());
  return '0x' + val.toString(16).padStart(64, '0');
}

export async function generateProof(inputs: ProofInputs): Promise<{
  proof: Uint8Array;
  publicInputs: Uint8Array;
}> {
  // Validate corridor bounds
  if (inputs.amount < inputs.corridorMin || inputs.amount > inputs.corridorMax) {
    throw new Error(
      `Amount ${inputs.amount} is outside corridor bounds [${inputs.corridorMin}, ${inputs.corridorMax}]`
    );
  }

  // Ensure KYC Tree is initialized
  await initKycTree();

  const kycPathBytes = getMerkleProof(inputs.leafIndex);
  if (!kycPathBytes || kycPathBytes.length === 0) {
    throw new Error('Could not generate Merkle proof — invalid leaf index');
  }
  
  // Format merkle path for Noir (strings of hex values)
  const merkle_path = kycPathBytes.map(b => '0x' + bytesToHex(b));
  const kycRootBytes = getKycRoot();
  const kyc_root = '0x' + bytesToHex(kycRootBytes);

  // Initialize Barretenberg to compute Pedersen hashes matching the Noir circuit
  console.log("Initializing Barretenberg for hash computation...");
  const api = await Barretenberg.new({ threads: 1 });

  let nullifier_hash: string;
  let amount_commitment: string;

  try {
    // nullifier_hash = pedersen_hash([nullifier_secret, kyc_leaf_index])
    nullifier_hash = await pedersenHashTwo(api, inputs.nullifierSecret, BigInt(inputs.leafIndex));
    // amount_commitment = pedersen_hash([amount, nullifier_secret])
    amount_commitment = await pedersenHashTwo(api, BigInt(inputs.amount), inputs.nullifierSecret);
  } finally {
    await api.destroy();
  }

  console.log("Fetching Noir circuit...");
  const res = await fetch('/circuits/zkremit.json');
  if (!res.ok) throw new Error("Failed to load circuit artifact");
  const circuit = await res.json();

  console.log("Initializing Noir and UltraHonkBackend...");
  const noir = new Noir(circuit);
  // Pass the full circuit object — UltraHonkBackend reads .bytecode internally
  const backend = new UltraHonkBackend(circuit, { threads: 1 });

  const parsedInputs = {
    amount: bigintToHex(inputs.amount),
    nullifier_secret: bigintToHex(inputs.nullifierSecret),
    kyc_leaf_index: bigintToHex(inputs.leafIndex),
    kyc_merkle_path: merkle_path,
    kyc_merkle_root: kyc_root,
    nullifier_hash,
    corridor_id: bigintToHex(inputs.corridorId),
    corridor_min: bigintToHex(inputs.corridorMin),
    corridor_max: bigintToHex(inputs.corridorMax),
    amount_commitment,
  };

  console.log("Generating witness...", parsedInputs);
  let witness;
  try {
     const execution = await noir.execute(parsedInputs);
     witness = execution.witness;
  } catch(e: any) {
     console.error("Witness generation failed:", e.message);
     throw new Error(`Witness generation failed: ${e.message}. Check that amount and KYC merkle proof are valid.`);
  }

  console.log("Generating UltraHonk proof (this may take a few seconds)...");
  let proofData;
  try {
    // noir.execute() returns a witness compressed with ACVM's compressWitnessStack (msgpack/bincode).
    // UltraHonkBackend.generateProof() calls gunzip() internally expecting gzip format.
    // Wrap the witness in gzip so the backend can decompress it correctly.
    const gzippedWitness = gzipSync(witness);
    proofData = await backend.generateProof(gzippedWitness);
  } catch (e: any) {
    console.error("Proving failed:", e.message);
    throw new Error(`Proof generation failed: ${e.message}`);
  }

  // The contract expects EXACTLY a 192-byte array combining all the required public inputs in a specific order:
  // [kyc_root(32), nullifier_hash(32), corridor_id(32), corridor_min(32), corridor_max(32), amount_commitment(32)]
  const packedPublicInputs = new Uint8Array(192);
  packedPublicInputs.set(kycRootBytes, 0);

  // nullifier_hash and amount_commitment are '0x'-prefixed 64-char hex strings
  const nullifier_hash_hex = nullifier_hash.replace('0x', '').padStart(64, '0');
  const amount_commitment_hex = amount_commitment.replace('0x', '').padStart(64, '0');

  // Convert hex string back to bytes for packing
  const nhBytes = new Uint8Array(nullifier_hash_hex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  packedPublicInputs.set(nhBytes, 32);
  
  new DataView(packedPublicInputs.buffer).setUint32(64 + 28, inputs.corridorId, false);
  new DataView(packedPublicInputs.buffer).setBigUint64(96 + 24, BigInt(inputs.corridorMin), false);
  new DataView(packedPublicInputs.buffer).setBigUint64(128 + 24, BigInt(inputs.corridorMax), false);
  
  const acBytes = new Uint8Array(amount_commitment_hex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  packedPublicInputs.set(acBytes, 160);

  console.log("✅ Proof generation complete");

  return {
    proof: proofData.proof,
    publicInputs: packedPublicInputs,
  };
}
