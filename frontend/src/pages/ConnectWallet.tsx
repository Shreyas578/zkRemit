import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useWallet from '../hooks/useWallet';

export default function ConnectWallet() {
  const navigate = useNavigate();
  const { isConnected, publicKey, connect, isConnecting } = useWallet();

  const handleConnect = async () => {
    const success = await connect();
    if (success) {
      setTimeout(() => navigate('/dashboard'), 1000);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative bg-surface overflow-hidden">
      {/* Atmospheric Background Elements */}
      <div className="fixed inset-0 cyber-grid opacity-20 pointer-events-none"></div>
      <div className="fixed top-[-10%] right-[-10%] w-[500px] h-[500px] bg-surface-tint opacity-10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="fixed bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-secondary-container opacity-15 rounded-full blur-[120px] pointer-events-none"></div>
      
      {/* Header Navigation (Simplified for Transactional Focus) */}
      <nav className="fixed top-0 left-0 w-full flex justify-between items-center px-margin-desktop h-20 z-50">
        <div className="flex items-center gap-2">
          <span className="font-display-lg text-headline-md bg-gradient-to-r from-surface-tint to-secondary-container bg-clip-text text-transparent">zkRemit</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-high border border-outline-variant/30">
            <span className="w-2 h-2 rounded-full bg-surface-tint animate-pulse"></span>
            <span className="font-label-sm text-on-surface-variant uppercase tracking-widest">Stellar Testnet</span>
          </div>
        </div>
      </nav>
      
      {/* Main Content Canvas */}
      <main className="w-full max-w-[1440px] px-margin-mobile md:px-margin-desktop py-3xl flex flex-col items-center justify-center relative z-10">
        
        {/* Auth Container */}
        <div className="w-full max-w-lg glass-card rounded-2xl p-xl flex flex-col items-center gap-xl glow-border relative overflow-hidden">
          {/* Decorative Light Sweep */}
          <div className="absolute -top-[50%] -left-[50%] w-[200%] h-[200%] bg-gradient-to-br from-surface-tint/5 to-transparent rotate-45 pointer-events-none"></div>
          
          {/* Branding Section */}
          <div className="flex flex-col items-center gap-md text-center">
            <div className="animate-float">
              <img 
                alt="zkRemit Shield Logo" 
                className="h-32 w-32 object-contain filter drop-shadow-[0_0_15px_rgba(0,219,231,0.4)]" 
                src="/logo.png"
              />
            </div>
            <div>
              <h1 className="font-headline-lg text-headline-lg text-on-surface mb-sm">Secure Your Entry</h1>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">
                Connect your wallet to access the privacy-first remittance layer.
              </p>
            </div>
          </div>
          
          {/* Value Props Chips */}
          <div className="flex flex-wrap justify-center gap-sm">
            <div className="px-3 py-1 rounded-full border border-surface-tint/20 bg-surface-tint/5 flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-surface-tint">verified_user</span>
              <span className="font-label-sm text-surface-tint">Private</span>
            </div>
            <div className="px-3 py-1 rounded-full border border-secondary-fixed-dim/20 bg-secondary-container/10 flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-secondary-fixed-dim">gavel</span>
              <span className="font-label-sm text-secondary-fixed-dim">Compliant</span>
            </div>
            <div className="px-3 py-1 rounded-full border border-primary-fixed/20 bg-primary-fixed/5 flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-primary-fixed">public</span>
              <span className="font-label-sm text-primary-fixed">Borderless</span>
            </div>
          </div>
          
          {/* Action Area */}
          <div className="w-full space-y-md z-10">
            <button 
              className="group relative w-full h-14 bg-gradient-to-r from-surface-tint to-secondary-container rounded-xl overflow-hidden shadow-lg transition-all duration-300 active:scale-[0.98] hover:shadow-[0_0_30px_rgba(0,219,231,0.3)] disabled:opacity-50 disabled:cursor-not-allowed" 
              onClick={handleConnect}
              disabled={isConnecting}
            >
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <div className="flex items-center justify-center gap-3 relative z-10">
                <span className="font-headline-md text-label-md text-white">
                  {isConnecting ? 'Connecting...' : isConnected ? 'Connected' : 'Connect xBull Wallet'}
                </span>
              </div>
            </button>
            <p className="font-label-sm text-label-sm text-center text-on-surface-variant/60">
              By connecting, you agree to our <a className="text-surface-tint hover:underline" href="#">Terms of Service</a>.
            </p>
          </div>
          
          {/* Security Footnote */}
          <div className="w-full pt-md border-t border-outline-variant/10 flex justify-center items-center gap-4">
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-sm text-surface-tint" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
              <span className="font-label-sm text-[10px] uppercase tracking-tighter text-on-surface-variant">zk-SNARK Secured</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-sm text-secondary-fixed-dim" style={{ fontVariationSettings: "'FILL' 1" }}>encrypted</span>
              <span className="font-label-sm text-[10px] uppercase tracking-tighter text-on-surface-variant">Stellar Anchored</span>
            </div>
          </div>
        </div>
        
        {/* Additional Information / Bento Hint */}
        <div className="mt-2xl grid grid-cols-1 md:grid-cols-3 gap-lg w-full max-w-4xl z-10">
          <div className="glass-card p-md rounded-xl border-l-2 border-l-surface-tint">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-surface-tint">speed</span>
              <h3 className="font-label-md text-on-surface">Sub-second Finality</h3>
            </div>
            <p className="font-body-md text-label-sm text-on-surface-variant">Stellar network ensures your remittances settle in seconds, not days.</p>
          </div>
          <div className="glass-card p-md rounded-xl border-l-2 border-l-secondary-container">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-secondary-fixed-dim">visibility_off</span>
              <h3 className="font-label-md text-on-surface">Zero-Knowledge</h3>
            </div>
            <p className="font-body-md text-label-sm text-on-surface-variant">Proof of payment without revealing transaction amounts or identities.</p>
          </div>
          <div className="glass-card p-md rounded-xl border-l-2 border-l-primary-fixed">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary-fixed">account_balance</span>
              <h3 className="font-label-md text-on-surface">Institution Ready</h3>
            </div>
            <p className="font-body-md text-label-sm text-on-surface-variant">Fully compliant with international remittance regulations via SEP-12.</p>
          </div>
        </div>
      </main>

      {/* Wallet Connection Simulation Overlay */}
      <div className={`fixed inset-0 z-[100] bg-surface/90 backdrop-blur-2xl flex items-center justify-center transition-all duration-500 ${isConnecting ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="flex flex-col items-center gap-xl text-center">
          <div className="relative w-24 h-24">
            <div className="absolute inset-0 rounded-full border-4 border-surface-tint/20"></div>
            <div className="absolute inset-0 rounded-full border-4 border-surface-tint border-t-transparent animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-surface-tint animate-pulse">rocket_launch</span>
            </div>
          </div>
          <div>
            <h2 className="font-headline-lg text-headline-lg shimmer-text">Waiting for xBull</h2>
            <p className="font-body-md text-body-md text-on-surface-variant">Confirm the connection request in your browser extension...</p>
          </div>
        </div>
      </div>
    </div>
  );
}
