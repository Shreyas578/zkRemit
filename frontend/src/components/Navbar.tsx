import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface/60 backdrop-blur-xl border-b border-white/10 h-20 flex items-center shadow-[0_0_20px_rgba(0,219,231,0.15)]">
      <div className="flex justify-between items-center w-full px-margin-desktop max-w-[1440px] mx-auto">
        <div className="flex items-center gap-md">
          <span className="text-headline-md font-display-lg bg-gradient-to-r from-surface-tint to-secondary-container bg-clip-text text-transparent">
            zkRemit
          </span>
        </div>
        
        <nav className="hidden md:flex items-center gap-xl">
          <Link 
            to="/dashboard" 
            className={`font-label-md text-label-md transition-colors ${location.pathname === '/dashboard' ? 'text-primary border-b-2 border-primary-fixed-dim pb-1' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Dashboard
          </Link>
          <Link 
            to="/identity" 
            className={`font-label-md text-label-md transition-colors ${location.pathname === '/identity' ? 'text-primary border-b-2 border-primary-fixed-dim pb-1' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Identity
          </Link>
          <Link 
            to="/network" 
            className={`font-label-md text-label-md transition-colors ${location.pathname === '/network' ? 'text-primary border-b-2 border-primary-fixed-dim pb-1' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Network
          </Link>
        </nav>

        <div className="flex items-center gap-md">
          <button className="material-symbols-outlined text-on-surface-variant hover:bg-white/5 p-2 rounded-full transition-all duration-300">
            notifications
          </button>
          <div className="flex items-center gap-sm bg-surface-container-high px-md py-sm rounded-full border border-outline-variant/20">
            <span className="material-symbols-outlined text-surface-tint">account_balance_wallet</span>
            <span className="text-label-sm font-label-sm">GBMS...3B6R</span>
          </div>
        </div>
      </div>
    </header>
  );
}
