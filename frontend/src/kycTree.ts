import { Barretenberg, Fr } from '@aztec/bb.js';

export const KYC_LEAVES_COUNT = 1024;
export const KYC_TREE_DEPTH = 10;

let kycLeaves: bigint[] = [];
let merkleTree: bigint[][] = []; // Level 0 is leaves, Level N is root
let bbApi: Barretenberg | null = null;

export const VERIFIED_IDENTITIES = [
  "GBU4YRK5T2R6H2XQHQK3B37T6D6B6A...", // User 1
  "GB5M2O3O6U2B4X2F6D6B6A...",          // User 2
  "GCB7Z3D2T6D6B6A...",                 // User 3
  "GDF4YRK5T2R6H2XQ...",                // User 4
  "GBU4YRK5T2R6H2XQHQK3B37T..."        // User 5
];

/**
 * pedersen_hash([a, b]) — matches Noir's std::hash::pedersen_hash.
 * Uses Barretenberg's native Pedersen hash with generator index 0.
 * Fr.toString() returns '0x<hex>' so BigInt() can consume it directly.
 */
async function pedersenHash(a: bigint, b?: bigint): Promise<bigint> {
  if (!bbApi) throw new Error('Barretenberg not initialized');
  const inputs = b !== undefined ? [new Fr(a), new Fr(b)] : [new Fr(a)];
  const result = await bbApi.pedersenHash(inputs, 0);
  // Fr.toString() returns '0x<64-char-hex>' — pass directly to BigInt
  return BigInt(result.toString());
}

function bigintToBytes(val: bigint): Uint8Array {
  const hex = val.toString(16).padStart(64, '0');
  return new Uint8Array(hex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
}

export async function initKycTree() {
  if (merkleTree.length > 0) return; // Already initialized

  console.log("🔐 Initializing KYC Merkle Tree with Pedersen hashes...");

  // Initialize Barretenberg once for the tree construction
  bbApi = await Barretenberg.new({ threads: 1 });

  try {
    // Build leaves: leaf_i = pedersen_hash([i]) — matches the Noir circuit's
    // `let kyc_leaf: Field = std::hash::pedersen_hash([kyc_leaf_index as Field]);`
    kycLeaves = new Array(KYC_LEAVES_COUNT).fill(0n);
    for (let i = 0; i < KYC_LEAVES_COUNT; i++) {
      kycLeaves[i] = await pedersenHash(BigInt(i));
    }

    merkleTree = await buildTree(kycLeaves);
    console.log("✅ KYC Tree initialized. Root:", '0x' + merkleTree[merkleTree.length - 1][0].toString(16));
  } finally {
    await bbApi.destroy();
    bbApi = null;
  }
}

async function buildTree(leaves: bigint[]): Promise<bigint[][]> {
  if (!bbApi) throw new Error('Barretenberg not initialized');
  const tree: bigint[][] = [leaves];
  let currentLevel = leaves;

  for (let d = 0; d < KYC_TREE_DEPTH; d++) {
    const nextLevel: bigint[] = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : 0n;
      nextLevel.push(await pedersenHash(left, right));
    }
    tree.push(nextLevel);
    currentLevel = nextLevel;
  }

  return tree;
}

export function getKycRoot(): Uint8Array {
  if (merkleTree.length === 0) throw new Error("Tree not initialized");
  return bigintToBytes(merkleTree[merkleTree.length - 1][0]);
}

export function getMerkleProof(leafIndex: number): Uint8Array[] {
  if (merkleTree.length === 0) throw new Error("Tree not initialized");

  const path: Uint8Array[] = [];
  let currentIndex = leafIndex;

  for (let level = 0; level < KYC_TREE_DEPTH; level++) {
    const isRight = currentIndex % 2 !== 0;
    const siblingIndex = isRight ? currentIndex - 1 : currentIndex + 1;
    const sibling = merkleTree[level][siblingIndex] ?? 0n;
    path.push(bigintToBytes(sibling));
    currentIndex = Math.floor(currentIndex / 2);
  }

  return path;
}
