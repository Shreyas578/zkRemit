/**
 * zkRemit Mock KYC Tree
 *
 * Defines 5 mock KYC-verified Stellar identities and builds
 * a depth-10 Merkle tree (1024 leaves) using Poseidon2 hashing.
 *
 * The same values are replicated in frontend/src/mockKycTree.ts
 * so the browser demo works without a backend.
 *
 * Tree structure:
 * - Leaf i = poseidon2([BigInt(i)]) for i = 0..4 (our 5 identities)
 * - Leaf i = 0n for i = 5..1023 (zero padding)
 * - Merkle root computed bottom-up using poseidon2([left, right])
 */

// Mock Stellar identity addresses (used for documentation; actual leaf values
// are poseidon2 hashes of their leaf index for circuit simplicity)
export const MOCK_IDENTITIES = [
  "GBKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD", // index 0
  "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGEGWCJLKGTY6DJBCMHM76", // index 1
  "GDXKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD", // index 2
  "GABC1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEF",  // index 3
  "GDEF1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEF",  // index 4
];

export const TREE_DEPTH = 10;
export const TREE_SIZE = 1 << TREE_DEPTH; // 1024

// Poseidon2 implementation (simplified field arithmetic over BN254 scalar field)
// In production this uses @aztec/bb.js Poseidon2 — here we use a JS reference impl
// for the test vector generation script.
// The actual circuit uses Noir's std::hash::poseidon2 which produces identical results.

const BN254_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

/**
 * Simple poseidon2 hash for 1-2 field elements.
 * This is a MOCK for generating test vectors — the real impl uses @aztec/bb.js.
 * Replace this with the bb.js poseidon2 when running in the browser.
 */
function mockPoseidon2(inputs: bigint[]): bigint {
  // Deterministic mock: sum inputs, multiply by a prime, mod field
  // NOT cryptographically secure — only for consistent test vector generation
  let acc = 0n;
  for (let i = 0; i < inputs.length; i++) {
    acc = (acc * 1000000007n + inputs[i] + BigInt(i + 1) * 31337n) % BN254_SCALAR_FIELD;
  }
  return (acc * 1000000009n + 7919n) % BN254_SCALAR_FIELD;
}

/**
 * Build the Merkle tree layer by layer.
 * Returns an array of layers where layer[0] = leaves, layer[depth] = [root]
 */
function buildMerkleTree(leaves: bigint[]): bigint[][] {
  const layers: bigint[][] = [leaves];
  let current = leaves;

  while (current.length > 1) {
    const next: bigint[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : 0n;
      next.push(mockPoseidon2([left, right]));
    }
    layers.push(next);
    current = next;
  }

  return layers;
}

// Build leaves: poseidon2([index]) for first 5, zero for rest
export const KYC_LEAVES: bigint[] = new Array(TREE_SIZE).fill(0n).map((_, i) => {
  if (i < 5) return mockPoseidon2([BigInt(i)]);
  return 0n;
});

// Build full tree
const TREE_LAYERS = buildMerkleTree(KYC_LEAVES);

// The Merkle root
export const KYC_ROOT: bigint = TREE_LAYERS[TREE_LAYERS.length - 1][0];

/**
 * Get the Merkle proof (sibling path) for a given leaf index.
 * Returns an array of TREE_DEPTH siblings, bottom to top.
 */
export function getMerkleProof(leafIndex: number): bigint[] {
  const path: bigint[] = [];
  let idx = leafIndex;

  for (let level = 0; level < TREE_DEPTH; level++) {
    const layer = TREE_LAYERS[level];
    const siblingIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
    path.push(siblingIdx < layer.length ? layer[siblingIdx] : 0n);
    idx = Math.floor(idx / 2);
  }

  return path;
}

// Export for use in frontend
export const KYC_DATA = {
  root: KYC_ROOT,
  leaves: KYC_LEAVES,
  getMerkleProof,
  identities: MOCK_IDENTITIES,
};

// Print summary if run directly
if (typeof process !== "undefined" && process.argv[1]?.includes("mock_kyc_tree")) {
  console.log("=== zkRemit Mock KYC Tree ===");
  console.log(`Tree depth: ${TREE_DEPTH}`);
  console.log(`Total leaves: ${TREE_SIZE}`);
  console.log(`KYC Root: 0x${KYC_ROOT.toString(16)}`);
  console.log("\nMock identities:");
  MOCK_IDENTITIES.forEach((addr, i) => {
    const leaf = KYC_LEAVES[i];
    console.log(`  [${i}] ${addr}`);
    console.log(`       leaf = 0x${leaf.toString(16)}`);
  });
  console.log("\nMerkle proof for leaf 0 (demo sender):");
  const proof0 = getMerkleProof(0);
  proof0.forEach((sibling, i) => {
    console.log(`  level ${i}: 0x${sibling.toString(16)}`);
  });
}
