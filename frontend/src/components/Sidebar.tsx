import { Link, useLocation, useNavigate } from 'react-router-dom';

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <aside className="flex flex-col fixed left-0 top-20 h-[calc(100vh-80px)] w-64 z-40 bg-surface-container-low/40 backdrop-blur-2xl border-r border-outline-variant/20 glassmorphism-glow hidden lg:flex">
      <div className="p-lg flex flex-col gap-sm">
        <div className="flex items-center gap-md mb-lg">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-surface-tint to-secondary-container p-[1px]">
            <div className="w-full h-full bg-surface rounded-[7px] flex items-center justify-center">
              <span className="material-symbols-outlined text-surface-tint" style={{ fontVariationSettings: "'FILL' 1" }}>
                security
              </span>
            </div>
          </div>
          <div>
            <p className="font-label-md text-label-md text-primary">zkRemit Protocol</p>
            <p className="font-label-sm text-label-sm text-on-surface-variant">Privacy-First</p>
          </div>
        </div>

        <button 
          onClick={() => navigate('/dashboard')}
          className="w-full bg-surface-tint text-on-primary-fixed font-label-md text-label-md py-md px-lg rounded-xl mb-xl hover:shadow-[0_0_25px_rgba(0,219,231,0.4)] transition-all duration-300 flex items-center justify-center gap-sm">
          <span className="material-symbols-outlined">add</span>
          New Transaction
        </button>

        <nav className="flex flex-col">
          <Link 
            to="/dashboard" 
            className={`py-3 px-6 flex items-center gap-md transition-all duration-200 ${
              location.pathname === '/dashboard' 
                ? 'bg-gradient-to-r from-primary-container/20 to-transparent border-l-4 border-surface-tint text-primary-fixed-dim translate-x-1' 
                : 'text-on-surface-variant hover:text-primary-fixed hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-outlined">send</span>
            <span className="font-label-md text-label-md">Send</span>
          </Link>

          <Link 
            to="/identity" 
            className={`py-3 px-6 flex items-center gap-md transition-all duration-200 ${
              location.pathname === '/identity' 
                ? 'bg-gradient-to-r from-primary-container/20 to-transparent border-l-4 border-surface-tint text-primary-fixed-dim translate-x-1' 
                : 'text-on-surface-variant hover:text-primary-fixed hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
            <span className="font-label-md text-label-md">Verification</span>
          </Link>

          <Link 
            to="/network" 
            className={`py-3 px-6 flex items-center gap-md transition-all duration-200 ${
              location.pathname === '/network' 
                ? 'bg-gradient-to-r from-primary-container/20 to-transparent border-l-4 border-surface-tint text-primary-fixed-dim translate-x-1' 
                : 'text-on-surface-variant hover:text-primary-fixed hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-outlined">hub</span>
            <span className="font-label-md text-label-md">Nodes</span>
          </Link>
        </nav>
      </div>

      <div className="mt-auto p-lg flex flex-col gap-sm border-t border-white/5">
        <button onClick={() => alert("Settings panel will be available in Mainnet V2.")} className="w-full text-left text-on-surface-variant hover:text-primary-fixed hover:bg-white/5 py-2 px-4 flex items-center gap-md transition-all duration-200">
          <span className="material-symbols-outlined text-[20px]">settings</span>
          <span className="font-label-sm text-label-sm">Settings</span>
        </button>
        <a href="https://github.com/NethermindEth/rs-soroban-ultrahonk" target="_blank" rel="noreferrer" className="w-full text-left text-on-surface-variant hover:text-primary-fixed hover:bg-white/5 py-2 px-4 flex items-center gap-md transition-all duration-200">
          <span className="material-symbols-outlined text-[20px]">help_outline</span>
          <span className="font-label-sm text-label-sm">Support</span>
        </a>
      </div>
    </aside>
  );
}
