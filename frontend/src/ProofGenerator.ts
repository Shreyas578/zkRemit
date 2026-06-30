import { getKycRoot, getMerkleProof, initKycTree, customHash2, bigintToBytes } from './kycTree';
import { Noir } from '@noir-lang/noir_js';
import { UltraHonkBackend } from '@noir-lang/backend_barretenberg';
import { decompressWitnessStack, compressWitness } from '@noir-lang/acvm_js';

// NOTE: The circuit uses custom_hash_1 / custom_hash_2 (simple polynomial field arithmetic),
// NOT Pedersen or Poseidon. All hash pre-images must use these exact functions.

export interface ProofInputs {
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

export async function generateProof(inputs: ProofInputs): Promise<{
  proof: Uint8Array;
  publicInputs: Uint8Array;
}> {
  if (inputs.amount < inputs.corridorMin || inputs.amount > inputs.corridorMax) {
    throw new Error(
      `Amount ${inputs.amount} is outside corridor bounds [${inputs.corridorMin}, ${inputs.corridorMax}]`
    );
  }

  // ── 1. Init KYC tree (synchronous bigint math, no WASM needed) ────────────
  await initKycTree();

  const kycPathBytes = getMerkleProof(inputs.leafIndex);
  const merkle_path  = kycPathBytes.map(b => '0x' + bytesToHex(b));
  const kycRootBytes = getKycRoot();
  const kyc_root     = '0x' + bytesToHex(kycRootBytes);

  // ── 2. Compute nullifier_hash and amount_commitment using circuit hashes ──
  // Circuit: nullifier_hash   = custom_hash_2(nullifier_secret, kyc_leaf_index)
  // Circuit: amount_commitment = custom_hash_2(amount, nullifier_secret)
  const nullifier_hash_val    = customHash2(inputs.nullifierSecret, BigInt(inputs.leafIndex));
  const amount_commitment_val = customHash2(BigInt(inputs.amount), inputs.nullifierSecret);

  const nullifier_hash    = '0x' + nullifier_hash_val.toString(16).padStart(64, '0');
  const amount_commitment = '0x' + amount_commitment_val.toString(16).padStart(64, '0');

  // ── 3. Load circuit ────────────────────────────────────────────────────────
  console.log("Fetching Noir circuit...");
  const res = await fetch('/circuits/zkremit.json');
  if (!res.ok) throw new Error("Failed to load circuit artifact at /circuits/zkremit.json");
  const circuit = await res.json();

  // ── 4. Execute witness (runs inside ACVM WASM) ─────────────────────────────
  console.log("Initializing Noir and UltraHonkBackend...");
  const noir    = new Noir(circuit);
  const backend = new UltraHonkBackend(circuit, { threads: 1 });

  const parsedInputs = {
    amount:            bigintToHex(inputs.amount),
    nullifier_secret:  bigintToHex(inputs.nullifierSecret),
    kyc_leaf_index:    bigintToHex(inputs.leafIndex),
    kyc_merkle_path:   merkle_path,
    kyc_merkle_root:   kyc_root,
    nullifier_hash,
    corridor_id:       bigintToHex(inputs.corridorId),
    corridor_min:      bigintToHex(inputs.corridorMin),
    corridor_max:      bigintToHex(inputs.corridorMax),
    amount_commitment,
  };

  console.log("Generating witness...");
  let witness: Uint8Array;
  try {
    const execution = await noir.execute(parsedInputs);
    witness = execution.witness;
  } catch (e: any) {
    console.error("Witness generation failed:", e.message);
    throw new Error(`Witness generation failed: ${e.message}`);
  }

  // ── 5. Prove ───────────────────────────────────────────────────────────────
  // noir.execute() → compressWitnessStack (multi-stack ACVM encoding)
  // backend.generateProof() expects single-map gzip (compressWitness format)
  // Bridge: decompressWitnessStack → [0].witness (WitnessMap) → compressWitness
  console.log("Generating UltraHonk proof (this may take a few seconds)...");
  let proofData: { proof: Uint8Array; publicInputs: string[] };
  try {
    const stack           = decompressWitnessStack(witness);
    const mainWitnessMap  = stack[0].witness;
    const singleCompressed = compressWitness(mainWitnessMap);
    proofData = await backend.generateProof(singleCompressed);
  } catch (e: any) {
    console.error("Proving failed:", e.message);
    throw new Error(`Proof generation failed: ${e.message}`);
  }

  // ── 6. Pack public inputs for the Soroban contract ─────────────────────────
  // Layout: [kyc_root(32), nullifier_hash(32), corridor_id(32),
  //          corridor_min(32), corridor_max(32), amount_commitment(32)] = 192 bytes
  const packedPublicInputs = new Uint8Array(192);

  packedPublicInputs.set(kycRootBytes, 0);

  packedPublicInputs.set(bigintToBytes(nullifier_hash_val), 32);

  new DataView(packedPublicInputs.buffer).setUint32(64 + 28, inputs.corridorId, false);
  new DataView(packedPublicInputs.buffer).setBigUint64(96 + 24, BigInt(inputs.corridorMin), false);
  new DataView(packedPublicInputs.buffer).setBigUint64(128 + 24, BigInt(inputs.corridorMax), false);

  packedPublicInputs.set(bigintToBytes(amount_commitment_val), 160);

  console.log("✅ Proof generation complete");
  return { proof: proofData.proof, publicInputs: packedPublicInputs };
}
