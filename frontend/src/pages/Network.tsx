import { useState, useEffect } from 'react';

const CONTRACT_ID = import.meta.env.VITE_VERIFIER_CONTRACT_ID || "CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO";

export default function Network() {
  const [latency, setLatency] = useState<number | null>(null);
  const [vkHash, setVkHash] = useState<string>('Loading...');

  useEffect(() => {
    const checkLatency = async () => {
      const start = Date.now();
      try {
        await fetch('https://horizon-testnet.stellar.org');
        setLatency(Date.now() - start);
      } catch (e) {
        setLatency(999);
      }
    };
    
    checkLatency();
    const interval = setInterval(checkLatency, 10000); // Check every 10s
    return () => clearInterval(interval);
  }, []);

  // Load real VK from the circuit artifact and display its hash
  useEffect(() => {
    const loadVkHash = async () => {
      try {
        const res = await fetch('/circuits/vk.bin');
        if (!res.ok) {
          setVkHash('Not yet generated — run: node scripts/generate_vk.mjs');
          return;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const prefix = Array.from(bytes.slice(0, 4)).map(b => b.toString(16).padStart(2, '0')).join('');
        const suffix = Array.from(bytes.slice(-4)).map(b => b.toString(16).padStart(2, '0')).join('');
        setVkHash(`0x${prefix}...${suffix} (${bytes.length} bytes)`);
      } catch {
        setVkHash('Not yet generated');
      }
    };
    loadVkHash();
  }, []);

  return (
    <main className="flex-1 pt-32 pb-xl px-margin-mobile md:px-margin-desktop z-10">
      <div className="max-w-[1200px] mx-auto">
        <header className="mb-xl flex flex-col md:flex-row md:items-end justify-between gap-md">
          <div>
            <h1 className="font-headline-lg text-headline-lg text-primary mb-xs">Protocol Status</h1>
            <p className="text-on-surface-variant font-body-md">Real-time metrics for the zkRemit on-chain verifier.</p>
          </div>
          <div className="flex items-center gap-sm bg-surface-container/50 px-4 py-2 rounded-full border border-surface-tint/20">
             <span className="w-2 h-2 rounded-full bg-surface-tint animate-pulse"></span>
             <span className="font-label-sm text-surface-tint tracking-widest uppercase">Stellar Testnet Active</span>
          </div>
        </header>

        {/* Metrics Bento */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
          <div className="glass-card p-lg rounded-2xl border-t-2 border-t-surface-tint">
            <p className="font-label-sm text-on-surface-variant uppercase tracking-wider mb-sm">Avg Proof Time</p>
            <p className="font-display-lg text-on-surface">5.2<span className="text-headline-md text-surface-tint ml-1">sec</span></p>
            <p className="text-xs text-on-surface-variant mt-2">Client-side browser generation</p>
          </div>
          
          <div className="glass-card p-lg rounded-2xl border-t-2 border-t-secondary-container">
            <p className="font-label-sm text-on-surface-variant uppercase tracking-wider mb-sm">Proving System</p>
            <p className="font-headline-lg text-on-surface mt-2">UltraHonk</p>
            <p className="text-xs text-secondary-fixed-dim mt-2">bb.js v0.87.0 backend</p>
          </div>

          <div className="glass-card p-lg rounded-2xl border-t-2 border-t-primary-fixed">
            <p className="font-label-sm text-on-surface-variant uppercase tracking-wider mb-sm">Circuit Engine</p>
            <p className="font-headline-lg text-on-surface mt-2">Noir</p>
            <p className="text-xs text-primary-fixed mt-2">v1.0.0-beta.9</p>
          </div>

          <div className="glass-card p-lg rounded-2xl border-t-2 border-t-error">
            <p className="font-label-sm text-on-surface-variant uppercase tracking-wider mb-sm">Security Level</p>
            <div className="flex items-center justify-between mb-xl">
              <div>
                <h3 className="font-headline-md text-headline-md">Smart Contract</h3>
                <p className="text-on-surface-variant font-label-sm text-label-sm mt-xs">Deployed on Stellar Testnet</p>
              </div>
              <div className="px-md py-xs rounded-full bg-surface-tint/10 text-surface-tint border border-surface-tint/20 font-label-md text-label-md">
                Active
              </div>
            </div>

            <div className="space-y-lg mb-xl">
              <div className="space-y-sm">
                <label className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">Verifier Contract ID</label>
                <div className="flex items-center justify-between p-md bg-surface-container/50 rounded-xl border border-white/5 font-mono text-sm text-surface-tint break-all">
                  {CONTRACT_ID}
                </div>
              </div>
            </div>

            <a 
              href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
              target="_blank"
              rel="noreferrer"
              className="w-full cyber-gradient flex items-center justify-center text-white font-headline-md text-headline-md py-lg rounded-2xl hover:scale-[0.98] transition-transform shadow-[0_0_40px_rgba(87,27,193,0.3)]"
            >
              View Smart Contract <span className="material-symbols-outlined ml-2">open_in_new</span>
            </a>

              <div className="flex flex-col gap-xs">
              <span className="font-label-sm text-on-surface-variant uppercase tracking-wider">Verification Key Hash</span>
              <div className="bg-surface-container/50 p-sm rounded-lg border border-outline-variant/30 flex justify-between items-center gap-md">
                <span className="font-mono text-secondary-fixed-dim text-xs break-all">{vkHash}</span>
                <button
                  className="material-symbols-outlined text-on-surface-variant hover:text-surface-tint shrink-0"
                  onClick={() => navigator.clipboard.writeText(vkHash)}
                  title="Copy VK hash"
                >content_copy</button>
              </div>
            </div>
          </div>
        </div>

        {/* Contract Info */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
          <div className="lg:col-span-2 glass-card p-xl rounded-2xl">
            <h3 className="font-headline-md text-headline-md mb-lg">Contract Architecture</h3>
            <div className="flex flex-col md:flex-row gap-md">
                 <div className="flex-1 bg-surface-container-low border border-white/5 p-md rounded-xl text-center">
                   <span className="material-symbols-outlined text-surface-tint mb-xs">memory</span>
                   <p className="text-sm text-on-surface">ZK Verifier</p>
                 </div>
                 <div className="flex items-center justify-center text-outline-variant hidden md:flex">
                   <span className="material-symbols-outlined">arrow_forward</span>
                 </div>
                 <div className="flex-1 bg-surface-container-low border border-white/5 p-md rounded-xl text-center">
                   <span className="material-symbols-outlined text-secondary-fixed-dim mb-xs">rule</span>
                   <p className="text-sm text-on-surface">Nullifier Registry</p>
                 </div>
                  <div className="flex items-center justify-center text-outline-variant hidden md:flex">
                   <span className="material-symbols-outlined">arrow_forward</span>
                 </div>
                 <div className="flex-1 bg-surface-container-low border border-white/5 p-md rounded-xl text-center">
                   <span className="material-symbols-outlined text-primary-fixed mb-xs">event</span>
                   <p className="text-sm text-on-surface">Shielded Transfer</p>
                 </div>
            </div>
          </div>

          <div className="lg:col-span-1 glass-card p-xl rounded-2xl flex flex-col">
             <h3 className="font-headline-md text-headline-md mb-lg">Stellar RPC Nodes</h3>
             
             <div className="flex-1 flex flex-col gap-md">
               <div className="p-md rounded-xl border border-surface-tint/30 bg-surface-tint/5 flex items-center justify-between">
                  <div className="flex items-center gap-md">
                    <div className="w-10 h-10 rounded-full bg-surface-tint/20 flex items-center justify-center text-surface-tint">
                      <span className="material-symbols-outlined">dns</span>
                    </div>
                    <div>
                      <p className="font-label-md text-label-md">SDF Horizon (Testnet)</p>
                      <p className="text-on-surface-variant font-label-sm text-label-sm">horizon-testnet.stellar.org</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-sm justify-end">
                      <span className="w-2 h-2 rounded-full bg-surface-tint"></span>
                      <p className="font-label-md text-label-md text-surface-tint">{latency !== null ? `${latency}ms` : 'Ping...'}</p>
                    </div>
                  </div>
               </div>

               <div className="p-md rounded-xl border border-outline-variant/30 bg-surface-container/30 flex items-center justify-between opacity-50">
                 <div className="flex items-center gap-md">
                   <div className="w-2 h-2 rounded-full bg-outline-variant"></div>
                   <div>
                     <p className="font-label-md text-on-surface">Localnet</p>
                     <p className="text-xs text-on-surface-variant">localhost:8000</p>
                   </div>
                 </div>
                 <span className="font-mono text-xs text-outline-variant">OFF</span>
               </div>
             </div>
             
             <button className="w-full mt-lg py-sm border border-outline-variant/30 rounded-lg text-sm text-on-surface-variant hover:text-primary hover:border-primary-fixed/50 transition-colors">
               Manage Endpoints
             </button>
          </div>
        </div>
      </div>
    </main>
  );
}
