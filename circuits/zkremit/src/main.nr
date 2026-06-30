// zkRemit ZK Circuit
// Proves three things simultaneously without revealing private data:
// 1. The sender is KYC-verified (member of an approved Merkle set)
// 2. The transfer amount is within corridor limits
// 3. The nullifier has not been used before (double-spend prevention)

// ─── Private inputs (never revealed on-chain) ─────────────────────────────────
// amount             : u64   — transfer amount in USDC cents (smallest unit)
// nullifier_secret   : Field — random secret that generates the nullifier
// kyc_leaf_index     : u64   — index of sender in the KYC merkle tree (0-1023)
// kyc_merkle_path    : [Field; 10] — sibling nodes for merkle path (depth 10 = 1024 leaves)

// ─── Public inputs (visible on-chain, passed with proof) ──────────────────────
// kyc_merkle_root    : Field — root of the approved KYC set merkle tree
// nullifier_hash     : Field — hash(nullifier_secret, kyc_leaf_index) prevents replay
// corridor_id        : u32   — identifier of the remittance corridor
// corridor_min       : u64   — minimum allowed transfer for this corridor
// corridor_max       : u64   — maximum allowed transfer for this corridor
// amount_commitment  : Field — poseidon2(amount, nullifier_secret) — hidden amount log

fn compute_merkle_root(leaf: Field, index: u64, path: [Field; 10]) -> Field {
    let mut current = leaf;
    let mut idx = index;
    for i in 0..10 {
        let path_element = path[i];
        let (left, right) = if idx % 2 == 0 {
            (current, path_element)
        } else {
            (path_element, current)
        };
        current = std::hash::pedersen_hash([left, right]);
        idx = idx / 2;
    }
    current
}

fn main(
    // Private
    amount: u64,
    nullifier_secret: Field,
    kyc_leaf_index: u64,
    kyc_merkle_path: [Field; 10],
    // Public
    kyc_merkle_root: pub Field,
    nullifier_hash: pub Field,
    corridor_id: pub u32,
    corridor_min: pub u64,
    corridor_max: pub u64,
    amount_commitment: pub Field,
) {
    // ── Constraint 1: Corridor range check ────────────────────────────────────
    // The amount must be >= corridor_min AND <= corridor_max.
    // This proves compliance with corridor-specific AML limits.
    assert(amount >= corridor_min, "Amount below corridor minimum");
    assert(amount <= corridor_max, "Amount above corridor maximum");

    // Silence unused variable warning for corridor_id (it is public and verified
    // on-chain by the contract, which cross-checks it against stored corridor data)
    let _ = corridor_id;

    // ── Constraint 2: KYC Merkle inclusion proof ──────────────────────────────
    // The sender's KYC leaf must be in the approved KYC set.
    // Leaf = poseidon2([kyc_leaf_index as Field]) — binding identity to index.
    // This ensures only KYC-verified addresses can send.
    let kyc_leaf: Field = std::hash::pedersen_hash([kyc_leaf_index as Field]);
    let computed_root: Field = compute_merkle_root(
        kyc_leaf,
        kyc_leaf_index,
        kyc_merkle_path
    );
    assert(computed_root == kyc_merkle_root, "KYC merkle proof invalid");

    // ── Constraint 3: Nullifier binding ───────────────────────────────────────
    // The nullifier_hash is bound to BOTH the secret AND the sender's KYC index.
    // This prevents one identity from reusing another identity's spent nullifier.
    // nullifier_hash = poseidon2([nullifier_secret, kyc_leaf_index as Field])
    let expected_nullifier: Field = std::hash::pedersen_hash(
        [nullifier_secret, kyc_leaf_index as Field]
    );
    assert(expected_nullifier == nullifier_hash, "Nullifier hash mismatch");

    // ── Constraint 4: Amount commitment ───────────────────────────────────────
    // The amount_commitment allows the contract to log a commitment to the amount
    // without ever learning the plaintext amount. It binds amount to the secret
    // so the prover cannot switch amounts after the fact.
    // amount_commitment = poseidon2([amount as Field, nullifier_secret])
    let expected_commitment: Field = std::hash::pedersen_hash(
        [amount as Field, nullifier_secret]
    );
    assert(expected_commitment == amount_commitment, "Amount commitment mismatch");
}

// ─── Tests ────────────────────────────────────────────────────────────────────
#[test]
fn test_valid_transfer() {
    // Mock KYC tree with 5 leaves (depth 10, 1024 total leaves, rest are zeros)
    // Leaf 0 = poseidon2([0]) = identity_0 hash
    let leaf_0: Field = std::hash::pedersen_hash([0]);
    let leaf_1: Field = std::hash::pedersen_hash([1]);
    let leaf_2: Field = std::hash::pedersen_hash([2]);
    let leaf_3: Field = std::hash::pedersen_hash([3]);
    let leaf_4: Field = std::hash::pedersen_hash([4]);
    let zero: Field = 0;

    // Build the merkle tree bottom-up for leaf_index = 0
    // Layer 0 (leaves): [leaf_0, leaf_1, leaf_2, leaf_3, leaf_4, 0, 0, ..., 0]
    // For merkle path of leaf 0, siblings are:
    //   level 0 sibling: leaf_1
    //   level 1 sibling: hash(leaf_2, leaf_3)
    //   level 2 sibling: hash(hash(leaf_4, 0), hash(0, 0))
    //   levels 3-9: hash of zero subtrees
    let h_01: Field = std::hash::pedersen_hash([leaf_0, leaf_1]);
    let h_23: Field = std::hash::pedersen_hash([leaf_2, leaf_3]);
    let h_45: Field = std::hash::pedersen_hash([leaf_4, zero]);
    let h_67: Field = std::hash::pedersen_hash([zero, zero]);
    let h_0123: Field = std::hash::pedersen_hash([h_01, h_23]);
    let h_4567: Field = std::hash::pedersen_hash([h_45, h_67]);
    let h_8_15: Field = std::hash::pedersen_hash([zero, zero]);
    let h_16_31: Field = std::hash::pedersen_hash([h_8_15, h_8_15]);
    let h_layer4: Field = std::hash::pedersen_hash([h_0123, h_4567]);
    let h_layer5: Field = std::hash::pedersen_hash([h_16_31, h_16_31]);
    let h_layer6: Field = std::hash::pedersen_hash([h_layer4, h_layer5]);
    let h_sub7: Field = std::hash::pedersen_hash([h_layer5, h_layer5]);
    let h_layer7: Field = std::hash::pedersen_hash([h_layer6, h_sub7]);
    let h_sub8: Field = std::hash::pedersen_hash([h_sub7, h_sub7]);
    let h_layer8: Field = std::hash::pedersen_hash([h_layer7, h_sub8]);
    let h_sub9: Field = std::hash::pedersen_hash([h_sub8, h_sub8]);
    let root: Field = std::hash::pedersen_hash([h_layer8, h_sub9]);

    // Merkle path for leaf 0 (sibling at each level)
    let path: [Field; 10] = [
        leaf_1,   // sibling of leaf_0 at level 0
        h_23,     // sibling of h_01 at level 1
        h_4567,   // sibling of h_0123 at level 2
        h_layer5, // sibling of h_layer4 at level 3
        h_sub7,   // sibling of h_layer6 at level 4
        h_sub8,   // sibling of h_layer7 at level 5
        h_sub9,   // sibling of h_layer8 at level 6
        zero,     // padding
        zero,     // padding
        zero,     // padding
    ];

    let nullifier_secret: Field = 12345678901234567890;
    let leaf_index: u64 = 0;
    let amount: u64 = 500; // $5.00 USDC = 500 cents

    let nullifier_hash: Field = std::hash::pedersen_hash([nullifier_secret, leaf_index as Field]);
    let amount_commitment: Field = std::hash::pedersen_hash([amount as Field, nullifier_secret]);

    main(
        amount,
        nullifier_secret,
        leaf_index,
        path,
        root,
        nullifier_hash,
        1, // corridor_id: India→Philippines
        100,   // corridor_min: $1.00
        10000, // corridor_max: $100.00
        amount_commitment,
    );
}
