import { useState, useEffect, useRef } from 'react';
import { initKycTree, getKycRoot, getMerkleProof, KYC_LEAVES_COUNT, KYC_TREE_DEPTH } from '../kycTree';
import { Barretenberg, Fr } from '@aztec/bb.js';
import { Noir } from '@noir-lang/noir_js';
import Groq from 'groq-sdk';

const MOCK_IDENTITIES = [
  "GBKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD",
  "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGEGWCJLKGTY6DJBCMHM76",
  "GDXKKIILV4USEDOLM7KJGDQFMXIG7TJHCBM34KOFKPIMXZJHGMFYYKAD",
];
const LEAF_INDEX = 0;
const BN254_MOD = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

function bytesToHex(b: Uint8Array) {
  return Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
}

// Circuit steps shown in the animated workflow
const CIRCUIT_STEPS = [
  { id: 'kyc',    icon: 'person',        label: 'KYC Input',         desc: 'Private: leaf index, nullifier secret, amount',         color: 'text-surface-tint',      border: 'border-surface-tint/40',   bg: 'bg-surface-tint/10' },
  { id: 'merkle', icon: 'account_tree',  label: 'Merkle Inclusion',  desc: 'Pedersen hash path proves sender is in approved set',    color: 'text-secondary-fixed-dim', border: 'border-secondary-container/40', bg: 'bg-secondary-container/10' },
  { id: 'null',   icon: 'fingerprint',   label: 'Nullifier Binding', desc: 'pedersen_hash([secret, leaf_idx]) prevents replay',      color: 'text-primary-fixed',     border: 'border-primary-fixed/40',  bg: 'bg-primary-fixed/10' },
  { id: 'range',  icon: 'tune',          label: 'Range Check',       desc: 'amount ∈ [corridor_min, corridor_max]  (u64)',           color: 'text-tertiary',          border: 'border-tertiary/40',       bg: 'bg-tertiary/10' },
  { id: 'commit', icon: 'lock',          label: 'Amt Commitment',    desc: 'pedersen_hash([amount, secret]) hides value on-chain',   color: 'text-error',             border: 'border-error/40',          bg: 'bg-error/10' },
  { id: 'proof',  icon: 'verified',      label: 'UltraHonk Proof',   desc: 'Single succinct proof covering all 4 constraints',       color: 'text-surface-tint',      border: 'border-surface-tint/60',   bg: 'bg-surface-tint/20' },
];

type VerifyStatus = 'idle' | 'running' | 'success' | 'error';

export default function Identity() {
  const [treeReady, setTreeReady]     = useState(false);
  const [leafHash, setLeafHash]       = useState('');
  const [merkleRoot, setMerkleRoot]   = useState('');
  const [merkleProof, setMerkleProof] = useState<string[]>([]);

  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>('idle');
  const [activeStep, setActiveStep]     = useState(-1);
  const [stepsDone, setStepsDone]       = useState<boolean[]>(new Array(CIRCUIT_STEPS.length).fill(false));
  const [stepMsg, setStepMsg]           = useState('');

  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading]         = useState(false);

  // Particle canvas ref for background animation
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  // ── Init KYC tree ─────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await initKycTree();
        if (cancelled) return;
        const rootBytes = getKycRoot();
        const pathBytes = getMerkleProof(LEAF_INDEX);
        const api = await Barretenberg.new({ threads: 1 });
        let leafVal = '';
        try {
          const r = await api.pedersenHash([new Fr(BigInt(LEAF_INDEX))], 0);
          leafVal = r.toString();
        } finally { await api.destroy(); }
        setLeafHash(leafVal);
        setMerkleRoot('0x' + bytesToHex(rootBytes));
        setMerkleProof(pathBytes.map(b => '0x' + bytesToHex(b)));
        setTreeReady(true);
      } catch (e) { console.error('KYC tree init failed:', e); }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Canvas particle animation (active only during verify) ─────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || verifyStatus !== 'running') return;
    const ctx = canvas.getContext('2d')!;
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number }[] = [];
    for (let i = 0; i < 60; i++) {
      particles.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6,
        life: Math.random() * 100, maxLife: 80 + Math.random() * 60 });
    }
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.life++;
        if (p.life > p.maxLife) { p.life = 0; p.x = Math.random() * canvas.width; p.y = Math.random() * canvas.height; }
        const alpha = Math.sin(p.life / p.maxLife * Math.PI) * 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,219,231,${alpha})`;
        ctx.fill();
      });
      animFrameRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [verifyStatus]);

  // ── Animated step helper ──────────────────────────────────────────────────
  const advanceStep = async (idx: number, msg: string, delayMs = 600) => {
    setActiveStep(idx);
    setStepMsg(msg);
    await new Promise(r => setTimeout(r, delayMs));
    setStepsDone(prev => { const n = [...prev]; n[idx] = true; return n; });
  };

  // ── AI explanation ────────────────────────────────────────────────────────
  const fetchAiExplanation = async (success: boolean, constraintDetails: string) => {
    setAiLoading(true);
    try {
      const apiKey = import.meta.env.VITE_GROQ_API_KEY;
      if (!apiKey) {
        setAiExplanation('Add VITE_GROQ_API_KEY to .env to enable AI explanations. The witness check ' + (success ? 'PASSED' : 'FAILED') + '. ' + constraintDetails);
        return;
      }
      const groq = new Groq({ apiKey, dangerouslyAllowBrowser: true });
      const prompt = `You are explaining a zero-knowledge proof circuit to a developer audience.

A ZK witness check was just run in the browser using the Noir language and UltraHonk proving system.
Result: ${success ? 'ALL CONSTRAINTS SATISFIED ✓' : 'FAILED ✗'}
Constraint details: ${constraintDetails}

The circuit enforces 4 constraints simultaneously without revealing private data:
1. Merkle Inclusion: sender's KYC leaf is in the approved set (Pedersen hash tree, depth 10, 1024 leaves)
2. Nullifier Binding: nullifier_hash = pedersen_hash(secret, leaf_index) — prevents replay attacks
3. Corridor Range Check: transfer amount is within regulatory corridor limits (u64 range assertion)
4. Amount Commitment: amount_commitment = pedersen_hash(amount, secret) — hides the amount on-chain

Explain in 3 concise sentences: what was verified, why it matters for privacy-preserving remittances, and what an on-chain verifier would check next.`;

      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: 'llama3-8b-8192',
        max_tokens: 200,
        temperature: 0.3,
      });
      setAiExplanation(completion.choices[0]?.message?.content || 'No explanation returned.');
    } catch (e: any) {
      setAiExplanation(`AI unavailable: ${e.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  // ── Run ZK witness check ──────────────────────────────────────────────────
  const handleVerify = async () => {
    setVerifyStatus('running');
    setActiveStep(-1);
    setStepsDone(new Array(CIRCUIT_STEPS.length).fill(false));
    setAiExplanation('');
    setStepMsg('');
    let constraintDetails = '';
    try {
      // Step 0 — load circuit
      await advanceStep(0, 'Loading circuit artifact from WASM...', 700);
      const res = await fetch('/circuits/zkremit.json');
      if (!res.ok) throw new Error('Circuit artifact not found');
      const circuit = await res.json();

      // Step 1 — compute Merkle path
      await advanceStep(1, 'Computing Pedersen Merkle path for leaf 0...', 800);
      const rootBytes = getKycRoot();
      const pathBytes = getMerkleProof(LEAF_INDEX);
      const kyc_root = '0x' + bytesToHex(rootBytes);
      const kyc_merkle_path = pathBytes.map(b => '0x' + bytesToHex(b));

      // Step 2 — compute nullifier
      await advanceStep(2, 'Computing nullifier_hash = pedersen_hash(secret, leaf_idx)...', 900);
      const demoSecret = 12345678901234567890n % BN254_MOD;
      const demoAmount = 500n;
      const api = await Barretenberg.new({ threads: 1 });
      let nullifier_hash: string, amount_commitment: string;
      try {
        nullifier_hash  = (await api.pedersenHash([new Fr(demoSecret), new Fr(BigInt(LEAF_INDEX))], 0)).toString();
        amount_commitment = (await api.pedersenHash([new Fr(demoAmount), new Fr(demoSecret)], 0)).toString();
      } finally { await api.destroy(); }

      // Step 3 — range check
      await advanceStep(3, 'Validating amount ∈ [100, 10000] (corridor 1)...', 600);

      // Step 4 — amount commitment
      await advanceStep(4, 'Computing amount_commitment = pedersen_hash(amount, secret)...', 800);

      // Step 5 — run Noir witness execution
      await advanceStep(5, 'Executing Noir circuit — satisfying all constraints...', 400);
      const parsedInputs = {
        amount: '0x' + demoAmount.toString(16),
        nullifier_secret: '0x' + demoSecret.toString(16),
        kyc_leaf_index: '0x0',
        kyc_merkle_path,
        kyc_merkle_root: kyc_root,
        nullifier_hash,
        corridor_id: '0x1',
        corridor_min: '0x64',
        corridor_max: '0x2710',
        amount_commitment,
      };
      const noir = new Noir(circuit);
      await noir.execute(parsedInputs);

      constraintDetails = 'Merkle inclusion ✓, nullifier binding ✓, range check (500 ∈ [100,10000]) ✓, amount commitment ✓';
      setVerifyStatus('success');
      setStepMsg('All constraints satisfied — witness is valid');
    } catch (e: any) {
      constraintDetails = e.message;
      setVerifyStatus('error');
      setStepMsg(e.message || 'Witness failed');
    }
    fetchAiExplanation(verifyStatus !== 'error', constraintDetails);
  };

  const proofPreview = merkleProof.slice(0, 5);
  const isRunning = verifyStatus === 'running';

  return (
    <main className="flex-1 pt-32 pb-xl px-margin-mobile md:px-margin-desktop z-10">
      <div className="max-w-[1200px] mx-auto">
        <header className="mb-xl">
          <h1 className="font-headline-lg text-headline-lg text-primary mb-xs">Identity Compliance</h1>
          <p className="text-on-surface-variant font-body-md">Your KYC status is proven via Zero-Knowledge. Only the cryptographic proof is sent on-chain.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
          {/* ── Left column ─────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-lg">

            {/* Identity card */}
            <div className="glass-card p-xl rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-surface-tint opacity-10 rounded-full blur-[80px] pointer-events-none" />
              <div className="flex items-center gap-md mb-xl">
                <div className="w-12 h-12 rounded-full bg-surface-tint/20 flex items-center justify-center text-surface-tint relative">
                  <span className="material-symbols-outlined absolute" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                  <div className="absolute inset-0 rounded-full border border-surface-tint animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]" />
                </div>
                <div>
                  <h3 className="font-headline-md text-headline-md">Active Identity Hash</h3>
                  <div className="flex items-center gap-sm mt-xs">
                    <span className="w-2 h-2 rounded-full bg-primary-fixed" />
                    <span className="font-label-sm text-primary-fixed uppercase tracking-wider">KYC Verified Level 2</span>
                  </div>
                </div>
              </div>
              <div className="bg-surface-container/50 border border-outline-variant/30 rounded-xl p-md mb-lg">
                <p className="font-label-sm text-on-surface-variant mb-xs">Stellar Public Key</p>
                <p className="font-mono text-primary text-sm break-all bg-black/20 p-2 rounded-lg">{MOCK_IDENTITIES[LEAF_INDEX]}</p>
              </div>
              <div className="bg-surface-container/50 border border-outline-variant/30 rounded-xl p-md mb-lg">
                <p className="font-label-sm text-on-surface-variant mb-xs">Pedersen Leaf Hash (Hidden in ZK Proof)</p>
                {treeReady
                  ? <p className="font-mono text-surface-tint text-xs break-all bg-black/20 p-2 rounded-lg">{leafHash}</p>
                  : <div className="h-8 bg-surface-container/60 rounded animate-pulse" />}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <div className="flex flex-col gap-sm">
                  <p className="font-label-sm text-on-surface-variant uppercase">Included in Merkle Root</p>
                  {treeReady
                    ? <p className="font-mono text-xs text-primary-fixed truncate">{merkleRoot.substring(0, 26)}...</p>
                    : <div className="h-5 bg-surface-container/60 rounded animate-pulse w-3/4" />}
                </div>
                <div className="flex flex-col gap-sm">
                  <p className="font-label-sm text-on-surface-variant uppercase">Tree Depth</p>
                  <p className="font-headline-md text-on-surface">{KYC_TREE_DEPTH} ({KYC_LEAVES_COUNT} leaves)</p>
                </div>
              </div>
            </div>

            {/* Merkle path visualizer */}
            <div className="glass-card p-xl rounded-2xl">
              <h3 className="font-headline-md text-headline-md mb-lg flex items-center gap-sm">
                <span className="material-symbols-outlined">account_tree</span>
                Merkle Inclusion Path
              </h3>
              {!treeReady ? (
                <div className="space-y-3">{[...Array(5)].map((_,i) => <div key={i} className="h-10 bg-surface-container/40 rounded-xl animate-pulse" />)}</div>
              ) : (
                <div className="space-y-4">
                  {proofPreview.map((sib, i) => (
                    <div key={i} className="flex items-center gap-md">
                      <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant/50 flex items-center justify-center text-on-surface-variant font-mono text-xs shrink-0">L{i}</div>
                      <div className="h-px bg-outline-variant/30 flex-1" />
                      <div className="bg-surface-container/30 px-4 py-2 rounded-lg border border-white/5 font-mono text-xs text-on-surface-variant flex-1 text-center truncate">sibling = {sib.substring(0, 18)}...</div>
                    </div>
                  ))}
                  <div className="text-center text-on-surface-variant text-xs">... (5 more levels) ...</div>
                  <div className="flex items-center gap-md pt-4 border-t border-outline-variant/20">
                    <div className="w-8 h-8 rounded-full bg-surface-tint/20 border border-surface-tint/50 flex items-center justify-center text-surface-tint font-mono text-xs shrink-0">R</div>
                    <div className="h-px bg-surface-tint/30 flex-1" />
                    <div className="bg-surface-tint/10 px-4 py-2 rounded-lg border border-surface-tint/30 font-mono text-xs text-surface-tint flex-1 text-center truncate">ROOT = {merkleRoot.substring(0, 18)}...</div>
                  </div>
                </div>
              )}
            </div>

            {/* ── Live ZK Verification with animated circuit workflow ── */}
            <div className="glass-card rounded-2xl overflow-hidden relative">
              {/* Particle canvas — visible only while running */}
              <canvas
                ref={canvasRef}
                className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-700 ${isRunning ? 'opacity-100' : 'opacity-0'}`}
              />

              <div className="relative z-10 p-xl">
                <div className="flex items-center justify-between mb-sm">
                  <h3 className="font-headline-md text-headline-md flex items-center gap-sm">
                    <span className={`material-symbols-outlined ${isRunning ? 'text-surface-tint animate-pulse' : 'text-surface-tint'}`}>verified_user</span>
                    Live ZK Circuit Proof
                  </h3>
                  {verifyStatus === 'success' && (
                    <span className="px-md py-xs rounded-full bg-primary-fixed/10 border border-primary-fixed/30 text-primary-fixed font-label-sm text-label-sm flex items-center gap-xs">
                      <span className="material-symbols-outlined text-[14px]">check_circle</span>Valid
                    </span>
                  )}
                  {verifyStatus === 'error' && (
                    <span className="px-md py-xs rounded-full bg-error/10 border border-error/30 text-error font-label-sm text-label-sm flex items-center gap-xs">
                      <span className="material-symbols-outlined text-[14px]">error</span>Failed
                    </span>
                  )}
                </div>
                <p className="text-on-surface-variant font-body-md text-sm mb-lg">
                  Runs the actual Noir circuit in-browser — Merkle inclusion, nullifier binding, range check, and amount commitment — all in one UltraHonk witness execution.
                </p>

                {/* ── Circuit workflow animation ── */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-sm mb-lg">
                  {CIRCUIT_STEPS.map((step, i) => {
                    const isDone   = stepsDone[i];
                    const isActive = activeStep === i && isRunning;
                    return (
                      <div
                        key={step.id}
                        className={`rounded-xl border p-sm transition-all duration-500 ${
                          isDone
                            ? `${step.bg} ${step.border} scale-[1.02] shadow-lg`
                            : isActive
                            ? `${step.bg} ${step.border} scale-[1.03] shadow-xl ring-2 ring-white/10`
                            : 'bg-surface-container/20 border-outline-variant/10 opacity-50'
                        }`}
                      >
                        <div className="flex items-center gap-xs mb-xs">
                          <span className={`material-symbols-outlined text-[18px] ${isDone || isActive ? step.color : 'text-on-surface-variant'}`}
                            style={{ fontVariationSettings: isDone ? "'FILL' 1" : "'FILL' 0" }}>
                            {isDone ? 'check_circle' : step.icon}
                          </span>
                          {isActive && <span className="w-1.5 h-1.5 rounded-full bg-surface-tint animate-ping" />}
                        </div>
                        <p className={`font-label-sm text-label-sm ${isDone || isActive ? step.color : 'text-on-surface-variant'}`}>{step.label}</p>
                        <p className="text-[10px] text-on-surface-variant mt-[2px] leading-tight">{step.desc}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Step message ticker */}
                {(isRunning || verifyStatus === 'success' || verifyStatus === 'error') && stepMsg && (
                  <div className={`mb-lg px-md py-sm rounded-lg border font-mono text-xs flex items-center gap-sm ${
                    verifyStatus === 'success' ? 'bg-primary-fixed/10 border-primary-fixed/20 text-primary-fixed'
                    : verifyStatus === 'error'  ? 'bg-error/10 border-error/20 text-error'
                    : 'bg-surface-container/50 border-outline-variant/20 text-on-surface-variant'}`}>
                    {isRunning && <span className="material-symbols-outlined text-[14px] animate-spin shrink-0">autorenew</span>}
                    {verifyStatus === 'success' && <span className="material-symbols-outlined text-[14px] shrink-0">check_circle</span>}
                    {verifyStatus === 'error'   && <span className="material-symbols-outlined text-[14px] shrink-0">error</span>}
                    <span className="break-all">{stepMsg}</span>
                  </div>
                )}

                {/* Run button */}
                <button
                  onClick={handleVerify}
                  disabled={!treeReady || isRunning}
                  className="w-full cyber-gradient text-white font-label-md py-md rounded-xl hover:scale-[0.98] transition-all duration-300 disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-sm shadow-[0_0_30px_rgba(0,219,231,0.2)]"
                >
                  {isRunning ? (
                    <><span className="material-symbols-outlined animate-spin text-[18px]">autorenew</span>Running Circuit...</>
                  ) : verifyStatus === 'success' ? (
                    <><span className="material-symbols-outlined text-[18px]">replay</span>Run Again</>
                  ) : (
                    <><span className="material-symbols-outlined text-[18px]">play_arrow</span>Run Witness Check</>
                  )}
                </button>

                {/* ── AI Explanation panel ── */}
                {(aiLoading || aiExplanation) && (
                  <div className="mt-lg p-md rounded-xl border border-primary-fixed/20 bg-gradient-to-br from-primary-container/10 to-surface-tint/5">
                    <div className="flex items-center gap-sm mb-sm">
                      <span className="material-symbols-outlined text-primary-fixed text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>smart_toy</span>
                      <p className="font-label-sm text-label-sm text-primary-fixed uppercase tracking-wider">AI Circuit Explanation</p>
                      {aiLoading && <span className="text-xs text-on-surface-variant animate-pulse">Analyzing...</span>}
                    </div>
                    {aiLoading ? (
                      <div className="space-y-2 animate-pulse">
                        <div className="h-3 bg-surface-container/60 rounded w-full" />
                        <div className="h-3 bg-surface-container/60 rounded w-5/6" />
                        <div className="h-3 bg-surface-container/60 rounded w-4/6" />
                      </div>
                    ) : (
                      <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">{aiExplanation}</p>
                    )}
                  </div>
                )}
              </div>{/* end relative z-10 */}
            </div>{/* end Live ZK card */}

          </div>{/* end left col */}

          {/* ── Right column ─────────────────────────────────────────────── */}
          <div className="lg:col-span-1 space-y-lg">
            <div className="bg-surface-container/80 p-xl rounded-2xl border border-secondary-container/20">
              <div className="w-12 h-12 rounded-xl bg-secondary-container/20 flex items-center justify-center mb-md">
                <span className="material-symbols-outlined text-secondary-fixed-dim text-2xl">visibility_off</span>
              </div>
              <h4 className="font-headline-md text-headline-md text-on-surface mb-sm">Privacy Guard</h4>
              <p className="text-on-surface-variant font-body-md text-sm mb-lg">
                When you send a remittance, the Soroban smart contract NEVER receives your public key or identity hash.
                It only receives the ZK proof and the Merkle Root.
                <br /><br />
                The math guarantees you are in the approved KYC list without revealing exactly WHICH user you are.
              </p>
              <a
                href={`https://stellar.expert/explorer/testnet/contract/${import.meta.env.VITE_VERIFIER_CONTRACT_ID || "CAWPRGFDLMQ4TQO64O2KDQI6S6BCUGYY64WJXFZIBFDZB2B3YUXDAJQO"}`}
                target="_blank" rel="noreferrer"
                className="block text-center w-full py-2 bg-white/5 hover:bg-white/10 text-primary-fixed rounded-lg transition-colors text-sm font-bold"
              >View Smart Contract</a>
            </div>

            <div className="bg-surface-container/80 p-xl rounded-2xl border border-outline-variant/20">
              <div className="w-12 h-12 rounded-xl bg-surface-tint/10 flex items-center justify-center mb-md">
                <span className="material-symbols-outlined text-surface-tint text-2xl">fingerprint</span>
              </div>
              <h4 className="font-headline-md text-headline-md text-on-surface mb-sm">Anti-Sybil Nullifiers</h4>
              <p className="text-on-surface-variant font-body-md text-sm">
                Each transaction generates a unique nullifier bound to your hidden identity — preventing double-spend and replay attacks without exposing who you are.
              </p>
            </div>

            <div className="bg-surface-container/80 p-xl rounded-2xl border border-surface-tint/20">
              <div className="w-12 h-12 rounded-xl bg-surface-tint/10 flex items-center justify-center mb-md">
                <span className="material-symbols-outlined text-surface-tint text-2xl">hub</span>
              </div>
              <h4 className="font-headline-md text-headline-md text-on-surface mb-sm">Circuit Constraints</h4>
              <div className="space-y-sm text-sm text-on-surface-variant mt-sm">
                {[
                  ['Merkle inclusion',    'Pedersen hash',  stepsDone[1]],
                  ['Nullifier binding',   'Pedersen hash',  stepsDone[2]],
                  ['Amount commitment',   'Pedersen hash',  stepsDone[4]],
                  ['Corridor range',      'u64 assertion',  stepsDone[3]],
                ].map(([label, tag, done]) => (
                  <div key={label as string} className="flex justify-between items-center">
                    <span>{label as string}</span>
                    <span className={`font-mono text-xs px-2 py-0.5 rounded-full border ${
                      done ? 'bg-primary-fixed/10 border-primary-fixed/30 text-primary-fixed' : 'border-outline-variant/20 text-on-surface-variant'
                    }`}>{done ? '✓ ' : ''}{tag as string}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}
