# zkRemit — Private Cross-Border Remittance

Cross-border remittance is an $800B/yr market, but users are often forced to choose between fast, cheap transactions on public blockchains (which expose their financial history to the world) and slow, expensive traditional systems.

**zkRemit** solves this by leveraging Stellar and Zero-Knowledge Proofs (ZKPs) to create a privacy-preserving remittance protocol.

## How It Works

zkRemit uses Noir circuits and Soroban smart contracts to enable shielded transfers:

1. **Private Amounts**: Transfer amounts are hidden. Only a cryptographic commitment is logged on-chain.
2. **KYC Compliance**: Senders prove they belong to an approved identity set (via a Merkle tree) without revealing *which* user they are.
3. **Corridor Limits**: The ZK proof verifies the hidden amount falls within regulatory min/max limits for a specific remittance corridor.
4. **Anti-Double Spend**: A unique nullifier ensures proofs cannot be replayed.

## The ZK Circuit (Noir)

The core logic is encoded in a Noir circuit (`circuits/zkremit/src/main.nr`):

- **Private Inputs**: `amount`, `nullifier_secret`, `kyc_leaf_index`, `kyc_merkle_path`
- **Public Inputs**: `kyc_merkle_root`, `nullifier_hash`, `corridor_id`, `corridor_min`, `corridor_max`, `amount_commitment`
- **Constraints**:
  - `corridor_min <= amount <= corridor_max`
  - `compute_merkle_root(poseidon2([kyc_leaf_index]), path) == kyc_merkle_root`
  - `poseidon2([nullifier_secret, kyc_leaf_index]) == nullifier_hash`
  - `poseidon2([amount, nullifier_secret]) == amount_commitment`

## Architecture

1. **Client (Browser)**: Generates the UltraHonk proof locally using `bb.js` and `noir_js`. Connects to Freighter/xBull.
2. **Contract (Soroban)**: Verifies the proof on-chain, checks the nullifier registry, and logs the shielded transfer event.
3. **Verifier (UltraHonk)**: Rust implementation of the Aztec UltraHonk verifier optimized for Soroban WASM.

## Setup & Execution

### Prerequisites
- Node.js 18+
- Rust & Cargo
- Stellar CLI ^3.2.0
- Docker (for local network)
- [just](https://github.com/casey/just) task runner

### Build Flow

```bash
# 1. Start local Stellar node
just start

# 2. Build Noir circuit & Soroban contract
just build-zkremit-circuit
just build-zkremit-contract

# 3. Build & start frontend
just frontend-build
just frontend-dev
```

## Known Limitations (Hackathon Scope)

1. **Proof Generation Time**: Client-side proving in the browser takes ~5-10 seconds depending on hardware.
2. **On-Chain Verification Cost**: The Soroban UltraHonk verifier is computationally heavy. On testnet, transaction fees are high, and localnet requires `--limits unlimited`. Future optimizations to the verifier crate are needed for production mainnet.
3. **Asset Contract Integration**: This version verifies the proof and logs the shielded event. It does not yet execute an atomic transfer via the Stellar Asset Contract (SAC).

## Future Vision

- **ZK Credit Scoring**: Prove income or repayment history without exposing raw bank statements.
- **Portable Reputation**: Carry your KYC/AML status across different DeFi protocols.
- **Multi-Asset Shielding**: Support private swaps alongside remittances.
