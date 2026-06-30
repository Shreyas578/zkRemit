# zkRemit — Real VK Deployment Guide

The contract no longer accepts empty verification keys. Follow these steps to deploy with the real UltraHonk VK.

## Prerequisites

- Node.js 18+
- The circuit artifact exists at `circuits/zkremit/target/zkremit.json` (already compiled)
- `VITE_DEPLOYER_SECRET` is set in `frontend/.env`
- Rust + `wasm32-unknown-unknown` target for contract build

## Step 1 — Generate the Verification Key

```bash
node scripts/generate_vk.mjs
```

This reads `circuits/zkremit/target/zkremit.json` (the compiled Noir circuit) and produces:

| File | Purpose |
|---|---|
| `circuits/zkremit/target/vk` | Raw binary VK for contract deployment |
| `circuits/zkremit/target/vk.hex` | Hex-encoded VK for copy/paste |
| `frontend/public/circuits/vk.bin` | VK served to the browser for display |

## Step 2 — Build the Soroban Contract

```bash
cargo build --target wasm32-unknown-unknown --release \
  --manifest-path contracts/zkremit/Cargo.toml
```

## Step 3 — Deploy the Contract

```bash
node scripts/deploy_contract.mjs
```

This deploys the contract constructor with the real VK bytes. The constructor will reject the deployment if the VK is malformed (no more empty VK bypass).

After deployment, update `frontend/.env`:

```
VITE_VERIFIER_CONTRACT_ID=<new contract ID printed by the script>
```

## Step 4 — Rebuild the Frontend

```bash
cd frontend && npm run build
```

## What Changed

### Contract (`contracts/zkremit/src/lib.rs`)
- `__constructor` now **requires** a non-empty, valid VK — empty bytes are rejected
- `verify_and_transfer` now **always** runs real UltraHonk proof verification
- The `if vk_bytes.len() > 0` bypass guards have been removed

### Frontend (`frontend/src/ProofGenerator.ts`)
- Uses `Barretenberg.pedersenHash` (from `@aztec/bb.js`) to compute `nullifier_hash` and `amount_commitment` — matching exactly what the Noir circuit's `std::hash::pedersen_hash` produces
- Removed dummy proof/witness fallback paths — errors now surface properly

### Frontend (`frontend/src/kycTree.ts`)
- Rebuilt with Barretenberg Pedersen hashes so the Merkle tree matches the circuit constraints
- The tree is now cryptographically consistent with the circuit

### Frontend (`frontend/src/pages/Network.tsx`)
- VK hash display now loads the real `vk.bin` from the public directory
