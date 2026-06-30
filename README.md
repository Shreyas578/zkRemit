# zkRemit — Private Cross-Border Remittance on Stellar

> Zero-knowledge proofs meet global payments. Send USDC across any corridor without revealing who you are, where the money came from, or how much you sent — while still proving full regulatory compliance on-chain.

---

## The Problem

Cross-border remittance is an **$800 billion/year market**. Today, users face a brutal tradeoff:

| Option | Speed | Cost | Privacy |
|---|---|---|---|
| Traditional banks (SWIFT) | 3–5 days | 5–10% fee | ✓ Private | 
| Public blockchain | Minutes | < $0.01 | ✗ Fully public |

Public blockchains expose every sender, recipient, and amount permanently. A worker sending $200 home to their family shouldn't broadcast that to the world.

**zkRemit** gives you both: the speed and cost of Stellar, with the financial privacy of zero-knowledge cryptography.

---

## What zkRemit Does

1. **Hides the amount** — A ZK commitment records that a valid transfer happened without logging the number.
2. **Proves KYC without revealing identity** — The sender proves they are in an approved Merkle set, without revealing which leaf they are.
3. **Enforces corridor limits on-chain** — The proof itself attests the hidden amount falls within the regulatory bounds of the selected corridor.
4. **Prevents double-spend** — Every proof includes a unique nullifier. The Soroban contract rejects replays.
5. **AI compliance copilot** — After each transfer, an LLM risk-assesses the transaction metadata (corridor, timing) without ever seeing the amount.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USER BROWSER                                │
│                                                                     │
│  ┌──────────────┐    ┌─────────────────────┐    ┌───────────────┐  │
│  │  React UI    │───▶│   ProofGenerator.ts │───▶│  kycTree.ts   │  │
│  │  (Dashboard, │    │                     │    │               │  │
│  │   Identity,  │    │  1. Build KYC tree  │    │ custom_hash_1 │  │
│  │   Network)   │    │  2. Compute hashes  │    │ custom_hash_2 │  │
│  └──────────────┘    │  3. noir.execute()  │    │ Merkle path   │  │
│         │            │  4. UltraHonkBackend│    └───────────────┘  │
│         │            │     .generateProof()│                       │
│         │            └─────────────────────┘                       │
│         │                      │                                   │
│         │                      │ proof bytes + public inputs       │
│         │                      ▼                                   │
│         │            ┌─────────────────────┐                       │
│         │            │   StellarSubmit.ts  │                       │
│         │            │  simulate → sign    │                       │
│         │            │  → send via RPC     │                       │
│         │            └─────────────────────┘                       │
└─────────────────────────────────────────────────────────────────────┘
                               │
                    Soroban RPC (testnet)
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    STELLAR TESTNET (Soroban)                        │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │              ZkRemitContract (WASM)                         │   │
│  │                                                             │   │
│  │  verify_and_transfer(proof, public_inputs, recipient, id)   │   │
│  │                                                             │   │
│  │  ┌──────────────────┐   ┌──────────────────────────────┐   │   │
│  │  │ Corridor Registry│   │    Nullifier Registry        │   │   │
│  │  │ id → (min, max)  │   │  BytesN<32> → bool           │   │   │
│  │  │ 1: $1–$100       │   │  (persistent storage)        │   │   │
│  │  │ 2: $5–$500       │   └──────────────────────────────┘   │   │
│  │  │ 3: $0.01–$1000   │                                       │   │
│  │  └──────────────────┘   ┌──────────────────────────────┐   │   │
│  │                         │    UltraHonkVerifier          │   │   │
│  │                         │  (ultrahonk-soroban-verifier) │   │   │
│  │                         │  456 field elements × 32 bytes│   │   │
│  │                         │  = 14,592 byte proof          │   │   │
│  │                         └──────────────────────────────┘   │   │
│  │                                                             │   │
│  │  On success: emit event(nullifier_hash, amount_commitment)  │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                               │
                    Off-chain storage
                               │
                               ▼
              ┌────────────────────────────┐
              │    Pinata IPFS             │
              │  ZK receipt (metadata,     │
              │  proof prefix, CID)        │
              └────────────────────────────┘
```

---

## The ZK Circuit

**File:** `circuits/zkremit/src/main.nr`  
**Compiler:** Nargo `0.36.0` / Barretenberg `0.87.0`  
**Proving system:** UltraHonk  
**Constraint count:** ~41,000

### Hash Functions

The circuit uses lightweight polynomial field arithmetic over the BN254 scalar field (no Pedersen, no Poseidon — chosen for simplicity at hackathon scope):

```noir
fn custom_hash_1(a: Field) -> Field {
    (a + 137) * 23 + a * a
}

fn custom_hash_2(a: Field, b: Field) -> Field {
    (a + 137) * (b + 23) + a * b
}
```

### Circuit I/O

```
┌─────────────────────────────────────────────────────────────────┐
│                     NOIR CIRCUIT MAIN                           │
│                                                                 │
│  PRIVATE INPUTS (never revealed)                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  amount          : u64   (transfer in USDC cents)       │   │
│  │  nullifier_secret: Field (random per-tx secret)         │   │
│  │  kyc_leaf_index  : u64   (sender's index in KYC set)    │   │
│  │  kyc_merkle_path : [Field; 10]  (sibling nodes)         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                           │                                     │
│  PUBLIC INPUTS (posted on-chain with proof)                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  kyc_merkle_root  : Field  (root of approved KYC set)   │   │
│  │  nullifier_hash   : Field  (prevents replay)            │   │
│  │  corridor_id      : u32    (which corridor)             │   │
│  │  corridor_min     : u64    (AML lower bound)            │   │
│  │  corridor_max     : u64    (AML upper bound)            │   │
│  │  amount_commitment: Field  (hides the amount)           │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### The Four Constraints

```
Constraint 1 — Corridor Range Check
────────────────────────────────────
  assert(amount >= corridor_min)
  assert(amount <= corridor_max)

  Proves: the hidden amount is within regulatory bounds
  without revealing the amount.


Constraint 2 — KYC Merkle Inclusion
─────────────────────────────────────
  leaf = custom_hash_1(kyc_leaf_index)
  root = compute_merkle_root(leaf, index, path)
  assert(root == kyc_merkle_root)

  Proves: sender is in the approved KYC set
  without revealing which identity they are.

  Tree: depth=10, 1024 leaves
  Hash: custom_hash_2(left, right) at each node


Constraint 3 — Nullifier Binding
──────────────────────────────────
  expected = custom_hash_2(nullifier_secret, kyc_leaf_index)
  assert(expected == nullifier_hash)

  Proves: nullifier is bound to THIS identity's secret.
  Prevents one identity from spending another's nullifier.


Constraint 4 — Amount Commitment
──────────────────────────────────
  expected = custom_hash_2(amount, nullifier_secret)
  assert(expected == amount_commitment)

  Proves: the on-chain commitment corresponds to the
  actual amount being transferred. Prevents switching
  amounts after the fact.
```

### Merkle Tree Diagram (depth 10, 1024 leaves)

```
Level 10 (root):    [        ROOT        ]
                   /                      \
Level 9:     [H_0..511]              [H_512..1023]
             /        \              /            \
Level 8:  [H_0..255] [H_256..511] ...            ...
           ...
Level 1:   [H(leaf_0,leaf_1)]  [H(leaf_2,leaf_3)]  ...
           /       \
Level 0:  leaf_0  leaf_1  leaf_2  ...  leaf_1023
          │
          custom_hash_1(0)   ← sender's leaf (KYC identity)

Merkle path for leaf_0 = [leaf_1, H(leaf_2,leaf_3), H(L4..7), ..., H(L512..1023)]
```

---

## Soroban Contract

**File:** `contracts/zkremit/src/lib.rs`

### State Layout

```
Instance storage:
  "vk"      → Bytes          (UltraHonk verification key, immutable after deploy)

Persistent storage:
  "nulls"   → Map<BytesN<32>, bool>   (spent nullifier registry)
  "corridrs"→ Map<u32, Corridor>      (approved corridor limits)
```

### Public Inputs Layout (192 bytes)

```
Offset   Size   Field
──────   ────   ─────────────────────────────────────
0        32     kyc_merkle_root      (BN254 Field)
32       32     nullifier_hash       (BN254 Field)
64       32     corridor_id          (u32, big-endian in last 4 bytes)
96       32     corridor_min         (u64, big-endian in last 8 bytes)
128      32     corridor_max         (u64, big-endian in last 8 bytes)
160      32     amount_commitment    (BN254 Field)
```

### verify_and_transfer Flow

```
verify_and_transfer(proof, public_inputs, recipient, corridor_id)
  │
  ├─ 1. Load VK from instance storage
  ├─ 2. Assert proof.len() == PROOF_BYTES (14,592)
  ├─ 3. Assert public_inputs.len() >= 192
  ├─ 4. Decode public inputs (corridor_id, min, max, nullifier_hash)
  ├─ 5. Assert pub_corridor_id == corridor_id (call arg)
  ├─ 6. Load corridor from registry → assert min/max match
  ├─ 7. Load nullifiers → assert nullifier_hash not spent
  ├─ 8. UltraHonkVerifier.verify(proof, public_inputs)  ← cryptographic check
  ├─ 9. Mark nullifier as spent
  └─ 10. Emit event: (nullifier_hash, amount_commitment, corridor_id)
```

---

## Technology Stack

| Layer | Technology | Version |
|---|---|---|
| ZK Circuit | Noir | `0.36.0` |
| Proving Backend | Barretenberg UltraHonk | `0.87.0` |
| Browser Prover | `@noir-lang/noir_js` | `0.36.0` |
| Browser Backend | `@noir-lang/backend_barretenberg` | `0.36.0` |
| On-chain Verifier | `ultrahonk-soroban-verifier` (Rust) | custom |
| Smart Contract Runtime | Soroban (Stellar) | `soroban-sdk 26.0.1` |
| Blockchain | Stellar Testnet | — |
| Frontend | React 18 + Vite + Tailwind | — |
| IPFS | Pinata | — |
| AI Compliance | Groq `llama-3.1-8b-instant` | — |

---

## Repository Structure

```
zkRemit/
├── circuits/
│   └── zkremit/
│       ├── src/main.nr          ← ZK circuit (4 constraints)
│       ├── Nargo.toml
│       └── target/
│           └── zkremit.json     ← compiled ACIR artifact (served to browser)
│
├── contracts/
│   └── zkremit/
│       └── src/lib.rs           ← Soroban verifier contract
│
├── crates/
│   └── ultrahonk-soroban-verifier/
│       └── src/                 ← Rust UltraHonk verifier (no_std, Soroban-compatible)
│           ├── verifier.rs
│           ├── sumcheck.rs
│           ├── shplemini.rs
│           └── ...
│
├── frontend/
│   ├── public/circuits/
│   │   └── zkremit.json         ← circuit artifact (copied here for Vite to serve)
│   └── src/
│       ├── ProofGenerator.ts    ← builds inputs, runs noir.execute(), UltraHonkBackend
│       ├── kycTree.ts           ← KYC Merkle tree (circuit-native hashes)
│       ├── StellarSubmit.ts     ← simulate → assemble → sign → send
│       ├── groqCompliance.ts    ← AI risk assessment via Groq
│       ├── pinata.ts            ← IPFS receipt upload
│       └── pages/
│           ├── Dashboard.tsx    ← send form, ZK status, history
│           ├── Identity.tsx     ← live ZK witness demo + AI explanation
│           └── Network.tsx      ← contract info, VK hash, node status
│
└── scripts/
    ├── generate_vk.mjs          ← generate real VK from circuit artifact
    └── deploy_contract.mjs      ← deploy contract with real VK
```

---

## Setup

### Prerequisites

```bash
node >= 18
rust + wasm32-unknown-unknown target
stellar-cli >= 3.2.0
```

### Environment Variables (`frontend/.env`)

```env
VITE_DEPLOYER_SECRET=S...          # Stellar keypair secret (testnet)
VITE_VERIFIER_CONTRACT_ID=C...     # Deployed contract address
VITE_GROQ_API_KEY=gsk_...          # Groq API key (optional — AI compliance)
VITE_PINATA_JWT=ey...              # Pinata JWT (optional — IPFS receipts)
```

### Run Frontend

```bash
cd frontend
npm install
npm run dev        # starts Vite with --force (clears WASM dep cache)
```

### Build & Deploy Contract (with real VK)

```bash
# 1. Generate VK from compiled circuit
node scripts/generate_vk.mjs

# 2. Build Soroban WASM
cargo build --target wasm32-unknown-unknown --release \
  --manifest-path contracts/zkremit/Cargo.toml

# 3. Deploy with real VK
node scripts/deploy_contract.mjs
# → prints new VITE_VERIFIER_CONTRACT_ID, update .env
```

### Recompile Circuit (if you modify main.nr)

```bash
# Requires nargo 0.36.0 and bb 0.87.0
./circuits/scripts/build_all.sh zkremit
# Then copy target/zkremit.json to frontend/public/circuits/
```

---

## Proof Generation Flow (Browser)

```
User clicks "Initiate ZK-Remit"
        │
        ▼
1. initKycTree()
   └─ build 1024-leaf Merkle tree using circuit-native hashes
   └─ synchronous bigint math, ~10ms

2. getMerkleProof(leafIndex=0)
   └─ extract 10 sibling nodes for the sender's leaf

3. Compute public inputs
   ├─ nullifier_hash    = custom_hash_2(nullifierSecret, leafIndex)
   └─ amount_commitment = custom_hash_2(amount, nullifierSecret)

4. noir.execute(parsedInputs)
   └─ runs ACVM WASM in browser
   └─ satisfies all 4 constraints
   └─ returns compressWitnessStack output

5. decompressWitnessStack → stack[0].witness → compressWitness
   └─ format bridge: ACVM multi-stack → single-map gzip

6. UltraHonkBackend.generateProof(witness)
   └─ runs Barretenberg WASM in browser
   └─ ~5 seconds, ~120MB memory
   └─ returns 14,592-byte proof

7. Pack 192-byte public inputs buffer
   └─ [kyc_root, nullifier_hash, corridor_id, min, max, amount_commitment]

8. StellarSubmit: simulate → assemble → sign → send
   └─ Soroban RPC on testnet
   └─ contract verifies proof on-chain
```

---

## Supported Corridors

| ID | Corridor | Min (USDC) | Max (USDC) |
|---|---|---|---|
| 1 | India (INR) → Philippines (PHP) | $1.00 | $100.00 |
| 2 | Mexico (MXN) → United States (USD) | $5.00 | $500.00 |
| 3 | Global (USDC) → Global (USDC) | $0.01 | $1,000.00 |
| 4 | UK (GBP) → Nigeria (NGN) | $0.50 | $200.00 |
| 5 | UAE (AED) → India (INR) | $1.00 | $1,500.00 |
| 6 | US (USD) → El Salvador (USDC) | $0.10 | $50.00 |
| 7 | Australia (AUD) → Indonesia (IDR) | $0.20 | $100.00 |
| 8 | Japan (JPY) → Philippines (PHP) | $10.00 | $5,000.00 |
| 9 | Germany (EUR) → Turkey (TRY) | $0.50 | $100.00 |
| 10 | Canada (CAD) → India (INR) | $0.50 | $200.00 |

---

## Known Limitations

- **No atomic token transfer yet** — The contract verifies the proof and emits the event. Wiring to the Stellar Asset Contract (SAC) for actual USDC movement is the next integration step.
- **Custom hash functions** — `custom_hash_1`/`custom_hash_2` are simple polynomial functions chosen for hackathon development speed. Production would use Poseidon2 for stronger ZK-friendliness and smaller constraint counts.
- **Single identity (leaf 0)** — The demo always uses leaf index 0. Multi-identity support requires a wallet integration that maps Stellar keys to KYC tree positions.
- **Browser proving time** — ~5 seconds on modern hardware. A proving server or recursive proof aggregation would reduce this to <1s.

---

## Future Roadmap

- **SAC integration** — Atomic USDC transfer triggered on successful proof verification
- **Poseidon2 hashes** — Drop-in replacement for stronger constraints
- **Wallet-bound KYC** — Map Freighter/xBull addresses to tree leaves
- **Recursive proofs** — Batch multiple transfers into one on-chain verification
- **ZK Credit Scoring** — Prove income or repayment history without revealing raw statements
- **Multi-asset** — Private swaps alongside remittances

---

## License

MIT
