import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import ConnectWallet from './pages/ConnectWallet';
import Dashboard from './pages/Dashboard';
import Identity from './pages/Identity';
import Network from './pages/Network';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

function AppContent() {
  const location = useLocation();
  const isConnectScreen = location.pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-surface overflow-x-hidden">
      {!isConnectScreen && <Navbar />}
      
      <div className="flex flex-1">
        {!isConnectScreen && <Sidebar />}
        
        <div className={`flex-1 ${!isConnectScreen ? 'lg:ml-64' : ''}`}>
          <Routes>
            <Route path="/" element={<ConnectWallet />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/identity" element={<Identity />} />
            <Route path="/network" element={<Network />} />
          </Routes>
        </div>
      </div>
      
      {/* Footer */}
      <footer className={`w-full flex flex-col md:flex-row justify-between items-center py-lg px-margin-desktop bg-surface-container-lowest border-t border-outline-variant/10 z-10 ${!isConnectScreen ? 'lg:ml-64 w-auto' : ''}`}>
        <div className="flex flex-col md:flex-row items-center gap-md mb-md md:mb-0">
          <span className="font-label-md font-bold text-surface-tint">zkRemit Protocol</span>
          <span className="text-label-sm text-on-surface-variant opacity-60">© 2024 zkRemit Protocol. Built on Stellar.</span>
        </div>
        <div className="flex gap-xl">
          <a href="#" className="text-label-sm text-on-surface-variant hover:text-surface-tint transition-all">Compliance</a>
          <a href="#" className="text-label-sm text-on-surface-variant hover:text-surface-tint transition-all">Privacy Policy</a>
          <a href="#" className="text-label-sm text-on-surface-variant hover:text-surface-tint transition-all">Terms of Service</a>
          <a href="#" className="text-label-sm text-on-surface-variant hover:text-surface-tint transition-all">Protocol Status</a>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
