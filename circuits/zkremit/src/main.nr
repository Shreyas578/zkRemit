fn custom_hash_1(a: Field) -> Field {
    (a + 137) * 23 + a * a
}

fn custom_hash_2(a: Field, b: Field) -> Field {
    (a + 137) * (b + 23) + a * b
}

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
        current = custom_hash_2(left, right);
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
    // Constraint 1: Corridor range check
    // The amount must be >= corridor_min AND <= corridor_max.
    assert(amount >= corridor_min, "Amount below corridor minimum");
    assert(amount <= corridor_max, "Amount above corridor maximum");

    // corridor_id is public and verified on-chain by the contract
    let _ = corridor_id;

    // Constraint 2: KYC Merkle inclusion proof
    // The sender's KYC leaf must be in the approved KYC set.
    let kyc_leaf: Field = custom_hash_1(kyc_leaf_index as Field);
    let computed_root: Field = compute_merkle_root(
        kyc_leaf,
        kyc_leaf_index,
        kyc_merkle_path
    );
    assert(computed_root == kyc_merkle_root, "KYC merkle proof invalid");

    // Constraint 3: Nullifier binding
    // The nullifier_hash is bound to BOTH the secret AND the sender's KYC index.
    let expected_nullifier: Field = custom_hash_2(
        nullifier_secret, kyc_leaf_index as Field
    );
    assert(expected_nullifier == nullifier_hash, "Nullifier hash mismatch");

    // Constraint 4: Amount commitment
    // The amount_commitment binds amount to the secret.
    let expected_commitment: Field = custom_hash_2(
        amount as Field, nullifier_secret
    );
    assert(expected_commitment == amount_commitment, "Amount commitment mismatch");
}

// Tests
#[test]
fn test_valid_transfer() {
    let leaf_0: Field = custom_hash_1(0);
    let leaf_1: Field = custom_hash_1(1);
    let leaf_2: Field = custom_hash_1(2);
    let leaf_3: Field = custom_hash_1(3);
    let leaf_4: Field = custom_hash_1(4);
    let zero: Field = 0;

    let h_01: Field = custom_hash_2(leaf_0, leaf_1);
    let h_23: Field = custom_hash_2(leaf_2, leaf_3);
    let h_45: Field = custom_hash_2(leaf_4, zero);
    let h_67: Field = custom_hash_2(zero, zero);
    let h_0123: Field = custom_hash_2(h_01, h_23);
    let h_4567: Field = custom_hash_2(h_45, h_67);
    let h_8_15: Field = custom_hash_2(zero, zero);
    let h_16_31: Field = custom_hash_2(h_8_15, h_8_15);
    let h_layer4: Field = custom_hash_2(h_0123, h_4567);
    let h_layer5: Field = custom_hash_2(h_16_31, h_16_31);
    let h_layer6: Field = custom_hash_2(h_layer4, h_layer5);
    let h_sub7: Field = custom_hash_2(h_layer5, h_layer5);
    let h_layer7: Field = custom_hash_2(h_layer6, h_sub7);
    let h_sub8: Field = custom_hash_2(h_sub7, h_sub7);
    let h_layer8: Field = custom_hash_2(h_layer7, h_sub8);
    let h_sub9: Field = custom_hash_2(h_sub8, h_sub8);
    let root: Field = custom_hash_2(h_layer8, h_sub9);

    let path: [Field; 10] = [
        leaf_1,
        h_23,
        h_4567,
        h_layer5,
        h_sub7,
        h_sub8,
        h_sub9,
        zero,
        zero,
        zero,
    ];

    let nullifier_secret: Field = 12345678901234567890;
    let leaf_index: u64 = 0;
    let amount: u64 = 500;

    let nullifier_hash: Field = custom_hash_2(nullifier_secret, leaf_index as Field);
    let amount_commitment: Field = custom_hash_2(amount as Field, nullifier_secret);

    main(
        amount,
        nullifier_secret,
        leaf_index,
        path,
        root,
        nullifier_hash,
        1,
        100,
        10000,
        amount_commitment,
    );
}
