// KYC Merkle tree — must use EXACTLY the same hash functions as the Noir circuit.
//
// circuits/zkremit/src/main.nr:
//   fn custom_hash_1(a: Field) -> Field { (a + 137) * 23 + a * a }
//   fn custom_hash_2(a: Field, b: Field) -> Field { (a + 137) * (b + 23) + a * b }
//
// All arithmetic is over the BN254 scalar field (mod BN254_MOD).

export const KYC_LEAVES_COUNT = 1024;
export const KYC_TREE_DEPTH = 10;

// BN254 scalar field modulus
const BN254_MOD = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

function fieldMod(n: bigint): bigint {
  return ((n % BN254_MOD) + BN254_MOD) % BN254_MOD;
}

/** Mirrors: fn custom_hash_1(a: Field) -> Field { (a + 137) * 23 + a * a } */
function customHash1(a: bigint): bigint {
  return fieldMod((a + 137n) * 23n + a * a);
}

/** Mirrors: fn custom_hash_2(a: Field, b: Field) -> Field { (a + 137) * (b + 23) + a * b } */
function customHash2(a: bigint, b: bigint): bigint {
  return fieldMod((a + 137n) * (b + 23n) + a * b);
}

export const VERIFIED_IDENTITIES = [
  "GBKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD",
  "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGEGWCJLKGTY6DJBCMHM76",
  "GDXKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD",
  "GABC1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEF",
  "GDEF1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEF",
];

let merkleTree: bigint[][] = []; // [0] = leaves, [DEPTH] = [root]

function bigintToBytes(val: bigint): Uint8Array {
  const hex = val.toString(16).padStart(64, '0');
  return new Uint8Array(hex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
}

export async function initKycTree() {
  if (merkleTree.length > 0) return;

  console.log("🔐 Initializing KYC Merkle Tree with circuit-native hash...");

  // leaf_i = custom_hash_1(i)  — matches: `let kyc_leaf = custom_hash_1(kyc_leaf_index as Field)`
  const leaves: bigint[] = Array.from({ length: KYC_LEAVES_COUNT }, (_, i) =>
    customHash1(BigInt(i))
  );

  // Build tree bottom-up using custom_hash_2 for interior nodes
  const tree: bigint[][] = [leaves];
  let level = leaves;
  for (let d = 0; d < KYC_TREE_DEPTH; d++) {
    const next: bigint[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left  = level[i];
      const right = i + 1 < level.length ? level[i + 1] : 0n;
      next.push(customHash2(left, right));
    }
    tree.push(next);
    level = next;
  }

  merkleTree = tree;
  console.log("✅ KYC Tree initialized. Root:", '0x' + merkleTree[KYC_TREE_DEPTH][0].toString(16));
}

export function getKycRoot(): Uint8Array {
  if (merkleTree.length === 0) throw new Error("KYC tree not initialized");
  return bigintToBytes(merkleTree[KYC_TREE_DEPTH][0]);
}

export function getMerkleProof(leafIndex: number): Uint8Array[] {
  if (merkleTree.length === 0) throw new Error("KYC tree not initialized");
  const path: Uint8Array[] = [];
  let idx = leafIndex;
  for (let level = 0; level < KYC_TREE_DEPTH; level++) {
    const siblingIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
    const sibling = merkleTree[level][siblingIdx] ?? 0n;
    path.push(bigintToBytes(sibling));
    idx = Math.floor(idx / 2);
  }
  return path;
}

// Export the hash functions so ProofGenerator can compute nullifier_hash and amount_commitment
export { customHash1, customHash2, fieldMod, bigintToBytes };
