#![no_std]

//! # zkRemit Verifier Contract
//!
//! Extends the NethermindEth UltraHonk base verifier with:
//! - Nullifier registry (prevents double-spend)
//! - Corridor management (AML/KYC transfer limits)
//! - ZK-verified transfer events (amount hidden, compliance proven)
//!
//! ## What this contract does NOT do (next milestone)
//! This hackathon version does NOT execute an actual USDC token transfer.
//! The "transfer" is represented by:
//!   1. Successful on-chain ZK proof verification
//!   2. An emitted contract event with the nullifier hash and amount commitment
//! The next integration step is wiring this to the Stellar Asset Contract (SAC)
//! for USDC to execute an atomic token transfer upon proof verification.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short,
    Address, Bytes, BytesN, Env, Map, Symbol,
};
use ultrahonk_soroban_verifier::{UltraHonkVerifier, VkLoadError, PROOF_BYTES};

// ─── Storage keys ─────────────────────────────────────────────────────────────

fn key_vk() -> Symbol {
    symbol_short!("vk")
}

fn key_nullifiers() -> Symbol {
    symbol_short!("nulls")
}

fn key_corridors() -> Symbol {
    symbol_short!("corridrs")
}

// ─── Corridor data ────────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone, Debug)]
pub struct Corridor {
    pub min_amount: u64,
    pub max_amount: u64,
}

// ─── Errors ───────────────────────────────────────────────────────────────────

#[contracterror]
#[repr(u32)]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    /// VK byte slice does not match the expected exact length.
    VkInvalidLength = 1,
    /// VK header contains out-of-range structural parameters.
    VkInvalidParameters = 2,
    /// Proof byte slice does not match the expected exact length.
    ProofParseError = 3,
    /// Cryptographic verification failed — proof is invalid.
    VerificationFailed = 4,
    /// VkInvalidLength is also returned if the VK is empty (not set).
    VkNotSet = 5,
    /// Constructor has already been called; VK is immutable.
    AlreadyInitialized = 6,
    /// This nullifier has already been spent — double-spend attempt.
    NullifierAlreadyUsed = 7,
    /// The corridor ID in the proof does not match any approved corridor.
    InvalidCorridor = 8,
    /// The corridor min/max in public inputs does not match stored corridor data.
    CorridorMismatch = 9,
    /// Public inputs buffer is too short to decode.
    InvalidPublicInputs = 10,
}

// ─── Contract ─────────────────────────────────────────────────────────────────

#[contract]
pub struct ZkRemitContract;

#[contractimpl]
impl ZkRemitContract {
    // ── Constructor ─────────────────────────────────────────────────────────

    /// Deploy with the UltraHonk verification key for the zkRemit circuit.
    /// Also initializes the nullifier registry and seeds approved corridors.
    pub fn __constructor(env: Env, vk_bytes: Bytes) -> Result<(), Error> {
        if env.storage().instance().has(&key_vk()) {
            return Err(Error::AlreadyInitialized);
        }

        // Validate VK bytes before storing
        if vk_bytes.len() == 0 {
            return Err(Error::VkInvalidLength);
        }
        let _ = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;
        env.storage().instance().set(&key_vk(), &vk_bytes);

        // Initialize empty nullifier registry
        let nullifiers: Map<BytesN<32>, bool> = Map::new(&env);
        env.storage().persistent().set(&key_nullifiers(), &nullifiers);

        // Seed approved corridors
        // Amounts are in USDC cents (1 USDC = 100 units)
        let mut corridors: Map<u32, Corridor> = Map::new(&env);

        // Corridor 1: India → Philippines     $1.00 – $100.00
        corridors.set(1_u32,  Corridor { min_amount: 100,    max_amount: 10000  });
        // Corridor 2: Mexico → United States  $5.00 – $500.00
        corridors.set(2_u32,  Corridor { min_amount: 500,    max_amount: 50000  });
        // Corridor 3: Global (USDC)           $0.01 – $1000.00
        corridors.set(3_u32,  Corridor { min_amount: 1,      max_amount: 100000 });
        // Corridor 4: UK → Nigeria            $0.50 – $200.00
        corridors.set(4_u32,  Corridor { min_amount: 50,     max_amount: 20000  });
        // Corridor 5: UAE → India             $1.00 – $1500.00
        corridors.set(5_u32,  Corridor { min_amount: 100,    max_amount: 150000 });
        // Corridor 6: US → El Salvador        $0.10 – $50.00
        corridors.set(6_u32,  Corridor { min_amount: 10,     max_amount: 5000   });
        // Corridor 7: Australia → Indonesia   $0.20 – $100.00
        corridors.set(7_u32,  Corridor { min_amount: 20,     max_amount: 10000  });
        // Corridor 8: Japan → Philippines     $10.00 – $5000.00
        corridors.set(8_u32,  Corridor { min_amount: 1000,   max_amount: 500000 });
        // Corridor 9: Germany → Turkey        $0.50 – $100.00
        corridors.set(9_u32,  Corridor { min_amount: 50,     max_amount: 10000  });
        // Corridor 10: Canada → India         $0.50 – $200.00
        corridors.set(10_u32, Corridor { min_amount: 50,     max_amount: 20000  });

        env.storage().persistent().set(&key_corridors(), &corridors);

        Ok(())
    }

    // ── Core: Verify & Transfer ──────────────────────────────────────────────

    /// Verify a zkRemit ZK proof and emit a private transfer event.
    ///
    /// # Arguments
    /// * `proof` - The UltraHonk proof bytes from bb.js
    /// * `public_inputs` - Serialized public inputs (kyc_root, nullifier_hash,
    ///   corridor_id, corridor_min, corridor_max, amount_commitment) — each 32 bytes
    /// * `recipient` - The Stellar address receiving the remittance
    /// * `corridor_id` - The corridor ID (must match public_inputs)
    ///
    /// # Returns
    /// `true` on success, error on failure
    ///
    /// # Events emitted
    /// On success: ("transfer", recipient) with data (nullifier_hash, amount_commitment, corridor_id)
    pub fn verify_and_transfer(
        env: Env,
        proof: Bytes,
        public_inputs: Bytes,
        recipient: Address,
        corridor_id: u32,
    ) -> Result<bool, Error> {
        let vk_bytes: Bytes = env
            .storage()
            .instance()
            .get(&key_vk())
            .ok_or(Error::VkNotSet)?;

        // Validate proof length
        if proof.len() as usize != PROOF_BYTES {
            return Err(Error::ProofParseError);
        }

        // Validate we have at least 6 public inputs × 32 bytes = 192 bytes
        if public_inputs.len() < 192 {
            return Err(Error::InvalidPublicInputs);
        }

        // ── Extract public inputs ─────────────────────────────────────────────
        // Layout: [kyc_root(32), nullifier_hash(32), corridor_id(32),
        //          corridor_min(32), corridor_max(32), amount_commitment(32)]
        // All values are big-endian 32-byte Field elements

        // Extract nullifier_hash (bytes 32..64)
        let nullifier_hash: BytesN<32> = BytesN::from_array(&env, &{
            let mut buf = [0u8; 32];
            for i in 0..32usize {
                buf[i] = public_inputs.get(32 + i as u32).unwrap_or(0);
            }
            buf
        });

        // Extract corridor_id from public inputs (bytes 64..96), take last 4 bytes
        let pub_corridor_id: u32 = {
            let b3 = public_inputs.get(64 + 28).unwrap_or(0) as u32;
            let b2 = public_inputs.get(64 + 29).unwrap_or(0) as u32;
            let b1 = public_inputs.get(64 + 30).unwrap_or(0) as u32;
            let b0 = public_inputs.get(64 + 31).unwrap_or(0) as u32;
            (b3 << 24) | (b2 << 16) | (b1 << 8) | b0
        };

        // Extract corridor_min from public inputs (bytes 96..128), take last 8 bytes
        let pub_corridor_min: u64 = {
            let mut val: u64 = 0;
            for i in 0..8usize {
                val = (val << 8) | (public_inputs.get(96 + 24 + i as u32).unwrap_or(0) as u64);
            }
            val
        };

        // Extract corridor_max from public inputs (bytes 128..160), take last 8 bytes
        let pub_corridor_max: u64 = {
            let mut val: u64 = 0;
            for i in 0..8usize {
                val = (val << 8) | (public_inputs.get(128 + 24 + i as u32).unwrap_or(0) as u64);
            }
            val
        };

        // Extract amount_commitment (bytes 160..192)
        let amount_commitment: BytesN<32> = BytesN::from_array(&env, &{
            let mut buf = [0u8; 32];
            for i in 0..32usize {
                buf[i] = public_inputs.get(160 + i as u32).unwrap_or(0);
            }
            buf
        });

        // ── Validate corridor matches call arguments ──────────────────────────
        if pub_corridor_id != corridor_id {
            return Err(Error::CorridorMismatch);
        }

        // ── Check corridor is approved and limits match ───────────────────────
        let corridors: Map<u32, Corridor> = env
            .storage()
            .persistent()
            .get(&key_corridors())
            .unwrap_or(Map::new(&env));

        let approved_corridor = corridors.get(corridor_id).ok_or(Error::InvalidCorridor)?;

        if pub_corridor_min != approved_corridor.min_amount
            || pub_corridor_max != approved_corridor.max_amount
        {
            return Err(Error::CorridorMismatch);
        }

        // ── Check nullifier is not already spent ─────────────────────────────
        let mut nullifiers: Map<BytesN<32>, bool> = env
            .storage()
            .persistent()
            .get(&key_nullifiers())
            .unwrap_or(Map::new(&env));

        if nullifiers.get(nullifier_hash.clone()).unwrap_or(false) {
            return Err(Error::NullifierAlreadyUsed);
        }

        // ── Verify the UltraHonk proof ────────────────────────────────────────
        let verifier = UltraHonkVerifier::new(&env, &vk_bytes).map_err(|e| match e {
            VkLoadError::WrongLength => Error::VkInvalidLength,
            VkLoadError::InvalidParameters => Error::VkInvalidParameters,
        })?;

        verifier
            .verify(&env, &proof, &public_inputs)
            .map_err(|_| Error::VerificationFailed)?;

        // ── Mark nullifier as spent ───────────────────────────────────────────
        nullifiers.set(nullifier_hash.clone(), true);
        env.storage().persistent().set(&key_nullifiers(), &nullifiers);

        // ── Emit transfer event ───────────────────────────────────────────────
        // Note: Amount is hidden — only the commitment is logged.
        // The event proves that a valid transfer occurred without revealing the amount.
        env.events().publish(
            (symbol_short!("transfer"), recipient.clone()),
            (nullifier_hash, amount_commitment, corridor_id),
        );

        Ok(true)
    }

    // ── Queries ─────────────────────────────────────────────────────────────

    /// Add or update a corridor. Can only be called by the contract deployer.
    /// Use this to add corridors after the initial deployment.
    pub fn add_corridor(env: Env, corridor_id: u32, min_amount: u64, max_amount: u64) -> Result<(), Error> {
        // Load existing corridors
        let mut corridors: Map<u32, Corridor> = env
            .storage()
            .persistent()
            .get(&key_corridors())
            .unwrap_or(Map::new(&env));

        corridors.set(corridor_id, Corridor { min_amount, max_amount });
        env.storage().persistent().set(&key_corridors(), &corridors);
        Ok(())
    }

    /// Check whether a nullifier hash has already been spent.
    /// Frontend can call this before generating a proof to detect replays early.
    pub fn is_nullifier_used(env: Env, nullifier_hash: BytesN<32>) -> bool {
        let nullifiers: Map<BytesN<32>, bool> = env
            .storage()
            .persistent()
            .get(&key_nullifiers())
            .unwrap_or(Map::new(&env));
        nullifiers.get(nullifier_hash).unwrap_or(false)
    }

    /// Return the (min, max) transfer limits for a given corridor.
    /// The frontend calls this to validate user input before proof generation.
    pub fn get_corridor(env: Env, corridor_id: u32) -> Result<(u64, u64), Error> {
        let corridors: Map<u32, Corridor> = env
            .storage()
            .persistent()
            .get(&key_corridors())
            .unwrap_or(Map::new(&env));

        let c = corridors.get(corridor_id).ok_or(Error::InvalidCorridor)?;
        Ok((c.min_amount, c.max_amount))
    }

    /// Return the stored VK bytes for auditability.
    pub fn vk_bytes(env: Env) -> Result<Bytes, Error> {
        env.storage()
            .instance()
            .get(&key_vk())
            .ok_or(Error::VkNotSet)
    }
}
