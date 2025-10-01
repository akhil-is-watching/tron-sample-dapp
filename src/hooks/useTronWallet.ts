import { useState, useEffect } from "react";
import type { TronWeb } from "tronweb";

declare global {
  interface Window {
    tronWeb?: TronWeb & {
      ready?: boolean;
    };
    tronLink?: {
      ready: boolean;
      request: (args: { method: string }) => Promise<{ code: number }>;
    };
  }
}

export function useTronWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [tronWeb, setTronWeb] = useState<TronWeb | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if TronLink is already connected
  useEffect(() => {
    const checkTronLink = async () => {
      if (window.tronWeb && window.tronWeb.ready) {
        try {
          const addr = window.tronWeb.defaultAddress.base58;
          if (addr) {
            setAddress(addr);
            setTronWeb(window.tronWeb);
          }
        } catch (err) {
          console.error("Error checking TronLink:", err);
        }
      }
    };

    // Initial check
    checkTronLink();

    // Check again after a delay (TronLink might need time to inject)
    const timer = setTimeout(checkTronLink, 1000);

    // Listen for account changes
    const handleAccountsChanged = () => {
      checkTronLink();
    };

    window.addEventListener("message", handleAccountsChanged);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("message", handleAccountsChanged);
    };
  }, []);

  const connect = async () => {
    setIsConnecting(true);
    setError(null);

    try {
      if (!window.tronLink) {
        throw new Error("TronLink wallet is not installed");
      }

      const response = await window.tronLink.request({
        method: "tron_requestAccounts",
      });

      if (response.code === 200) {
        // Wait for tronWeb to be available
        let attempts = 0;
        while ((!window.tronWeb || !window.tronWeb.ready) && attempts < 10) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          attempts++;
        }

        if (window.tronWeb && window.tronWeb.ready) {
          const addr = window.tronWeb.defaultAddress?.base58;
          if (addr) {
            console.log("TronWeb connected:", {
              ready: window.tronWeb.ready,
              address: addr,
              hasContract: !!window.tronWeb.contract,
              hasDefaultAddress: !!window.tronWeb.defaultAddress
            });
            setAddress(addr);
            setTronWeb(window.tronWeb);
          } else {
            throw new Error("No address available from TronWeb");
          }
        } else {
          console.error("TronWeb not ready:", {
            exists: !!window.tronWeb,
            ready: window.tronWeb?.ready,
            attempts
          });
          throw new Error("TronWeb not ready after connection");
        }
      } else {
        throw new Error("User rejected the connection request");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to connect to TronLink";
      setError(errorMessage);
      console.error("Error connecting to TronLink:", err);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    setAddress(null);
    setTronWeb(null);
    setError(null);
  };

  return {
    address,
    tronWeb,
    isConnecting,
    error,
    isConnected: !!address,
    connect,
    disconnect,
  };
}
