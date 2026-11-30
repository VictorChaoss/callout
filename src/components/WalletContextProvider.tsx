"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter, SolflareWalletAdapter } from "@solana/wallet-adapter-wallets";
import "@solana/wallet-adapter-react-ui/styles.css";
import { DEMO_CALLER_HANDLE, DEMO_CALLER_WALLET } from "@/lib/pump/constants";

interface DemoWalletContextValue {
  demoMode: boolean;
  setDemoMode: (v: boolean) => void;
  activeWallet: string;
  activeHandle: string;
  isConnected: boolean;
}

const DemoWalletContext = createContext<DemoWalletContextValue>({
  demoMode: true,
  setDemoMode: () => {},
  activeWallet: DEMO_CALLER_WALLET,
  activeHandle: DEMO_CALLER_HANDLE,
  isConnected: true,
});

function ActiveWalletBridge({ children }: { children: React.ReactNode }) {
  const { publicKey, connected } = useWallet();
  const [demoMode, setDemoMode] = useState(true);

  const value = useMemo<DemoWalletContextValue>(() => {
    if (connected && publicKey) {
      return {
        demoMode: false,
        setDemoMode,
        activeWallet: publicKey.toBase58(),
        activeHandle: `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}`,
        isConnected: true,
      };
    }
    return {
      demoMode,
      setDemoMode,
      activeWallet: demoMode ? DEMO_CALLER_WALLET : "",
      activeHandle: demoMode ? DEMO_CALLER_HANDLE : "",
      isConnected: demoMode,
    };
  }, [connected, publicKey, demoMode]);

  return (
    <DemoWalletContext.Provider value={value}>
      {children}
    </DemoWalletContext.Provider>
  );
}

export function useActiveWallet() {
  return useContext(DemoWalletContext);
}

export function SolanaWalletProvider({ children }: { children: React.ReactNode }) {
  const endpoint =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect={false}>
        <WalletModalProvider>
          <ActiveWalletBridge>{children}</ActiveWalletBridge>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
