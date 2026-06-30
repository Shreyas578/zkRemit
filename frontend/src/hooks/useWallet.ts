import { useState, useCallback } from 'react';

// Using a mock implementation for the hackathon demo since we just need to 
// simulate the xBull connection and use the provided public key.
// In a real app, this would use @creit.tech/stellar-wallets-kit or xBull's specific API.

export default function useWallet() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    
    // Simulate wallet connection delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Hardcoded xBull public key for the demo as requested
    const demoPublicKey = "GBMSHUPA5IDWYDIIHPG4QRNTGBROWFHRJHPWAOX6XQWTOMJMVJIQ3B6R";
    
    setPublicKey(demoPublicKey);
    setIsConnected(true);
    setIsConnecting(false);
    
    return true;
  }, []);

  const disconnect = useCallback(() => {
    setPublicKey(null);
    setIsConnected(false);
  }, []);

  return {
    isConnected,
    isConnecting,
    publicKey,
    connect,
    disconnect
  };
}
