import { KYC_DATA } from '../mockKycTree';

export default function Identity() {
  const leafIndex = 0; // Using the first demo identity
  const myLeaf = KYC_DATA.leaves[leafIndex];
  const myAddress = KYC_DATA.identities[leafIndex];
  const proof = KYC_DATA.getMerkleProof(leafIndex);

  return (
    <main className="flex-1 pt-32 pb-xl px-margin-mobile md:px-margin-desktop z-10">
      <div className="max-w-[1200px] mx-auto">
        <header className="mb-xl">
          <h1 className="font-headline-lg text-headline-lg text-primary mb-xs">Identity Compliance</h1>
          <p className="text-on-surface-variant font-body-md">Your KYC status is proven via Zero-Knowledge. Only the cryptograpic proof is sent on-chain.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
          {/* Active Identity Card */}
          <div className="lg:col-span-2 space-y-lg">
            <div className="glass-card p-xl rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-surface-tint opacity-10 rounded-full blur-[80px] pointer-events-none"></div>
              
              <div className="flex items-center gap-md mb-xl">
                <div className="w-12 h-12 rounded-full bg-surface-tint/20 flex items-center justify-center text-surface-tint relative">
                  <span className="material-symbols-outlined absolute" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                  <div className="absolute inset-0 rounded-full border border-surface-tint animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                </div>
                <div>
                  <h3 className="font-headline-md text-headline-md">Active Identity Hash</h3>
                  <div className="flex items-center gap-sm mt-xs">
                    <span className="w-2 h-2 rounded-full bg-primary-fixed"></span>
                    <span className="font-label-sm text-primary-fixed uppercase tracking-wider">KYC Verified Level 2</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-container/50 border border-outline-variant/30 rounded-xl p-md mb-lg">
                <p className="font-label-sm text-on-surface-variant mb-xs">Stellar Public Key</p>
                <p className="font-mono text-primary text-sm break-all bg-black/20 p-2 rounded-lg">{myAddress}</p>
              </div>

              <div className="bg-surface-container/50 border border-outline-variant/30 rounded-xl p-md mb-lg">
                <p className="font-label-sm text-on-surface-variant mb-xs">Poseidon2 Leaf Hash (Hidden in ZK Proof)</p>
                <p className="font-mono text-surface-tint text-sm break-all bg-black/20 p-2 rounded-lg">
                  0x{myLeaf.toString(16)}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md mt-lg">
                <div className="flex flex-col gap-sm">
                  <p className="font-label-sm text-on-surface-variant uppercase">Included in Merkle Root</p>
                  <p className="font-mono text-xs text-primary-fixed truncate">0x{KYC_DATA.root.toString(16).substring(0, 24)}...</p>
                </div>
                <div className="flex flex-col gap-sm">
                  <p className="font-label-sm text-on-surface-variant uppercase">Tree Depth</p>
                  <p className="font-headline-md text-on-surface">10 (1024 leaves)</p>
                </div>
              </div>
            </div>

            {/* Visualizer */}
            <div className="glass-card p-xl rounded-2xl">
               <h3 className="font-headline-md text-headline-md mb-lg flex items-center gap-sm">
                <span className="material-symbols-outlined">account_tree</span>
                Merkle Inclusion Path
              </h3>
              
              <div className="space-y-4">
                {proof.slice(0, 5).map((sibling, i) => (
                   <div key={i} className="flex items-center gap-md">
                    <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant/50 flex items-center justify-center text-on-surface-variant font-mono text-xs">
                      L{i}
                    </div>
                    <div className="h-px bg-outline-variant/30 flex-1"></div>
                    <div className="bg-surface-container/30 px-4 py-2 rounded-lg border border-white/5 font-mono text-xs text-on-surface-variant flex-1 text-center">
                      sibling = 0x{sibling.toString(16).substring(0, 16)}...
                    </div>
                  </div>
                ))}
                <div className="text-center text-on-surface-variant text-xs">... (5 more levels) ...</div>
                <div className="flex items-center gap-md pt-4 border-t border-outline-variant/20">
                   <div className="w-8 h-8 rounded-full bg-surface-tint/20 border border-surface-tint/50 flex items-center justify-center text-surface-tint font-mono text-xs">
                      R
                    </div>
                    <div className="h-px bg-surface-tint/30 flex-1"></div>
                    <div className="bg-surface-tint/10 px-4 py-2 rounded-lg border border-surface-tint/30 font-mono text-xs text-surface-tint flex-1 text-center">
                      ROOT = 0x{KYC_DATA.root.toString(16).substring(0, 16)}...
                    </div>
                </div>
              </div>
            </div>
          </div>

          {/* Privacy Guard Side Card */}
          <div className="lg:col-span-1 space-y-lg">
             <div className="bg-surface-container/80 p-xl rounded-2xl border border-secondary-container/20">
                <div className="w-12 h-12 rounded-xl bg-secondary-container/20 flex items-center justify-center mb-md">
                  <span className="material-symbols-outlined text-secondary-fixed-dim text-2xl">visibility_off</span>
                </div>
                <h4 className="font-headline-md text-headline-md text-on-surface mb-sm">Privacy Guard</h4>
                <p className="text-on-surface-variant font-body-md text-sm mb-lg">
                  When you send a remittance, the Soroban smart contract NEVER receives your public key or identity hash. 
                  It only receives the ZK proof and the Merkle Root. 
                  <br/><br/>
                  The math guarantees that you are in the approved KYC list without revealing exactly WHICH user you are.
                </p>
                <a 
                  href={`https://stellar.expert/explorer/testnet/contract/${import.meta.env.VITE_VERIFIER_CONTRACT_ID || "CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO"}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center w-full py-2 bg-white/5 hover:bg-white/10 text-primary-fixed rounded-lg transition-colors text-sm font-bold"
                >
                  View Smart Contract
                </a>
             </div>

              <div className="bg-surface-container/80 p-xl rounded-2xl border border-outline-variant/20">
                <div className="w-12 h-12 rounded-xl bg-surface-tint/10 flex items-center justify-center mb-md">
                  <span className="material-symbols-outlined text-surface-tint text-2xl">fingerprint</span>
                </div>
                <h4 className="font-headline-md text-headline-md text-on-surface mb-sm">Anti-Sybil Nullifiers</h4>
                <p className="text-on-surface-variant font-body-md text-sm">
                  To prevent double spending or replay attacks, each transaction generates a unique "Nullifier" bound to your hidden identity.
                </p>
             </div>
          </div>
        </div>
      </div>
    </main>
  );
}
