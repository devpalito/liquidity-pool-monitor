"use client";

import { useEffect, useState } from "react";

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window { ethereum?: EthereumProvider }
}

function shortAddress(address: string) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}

export default function WalletConnection() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Not connected");

  useEffect(() => {
    const provider = window.ethereum;
    if (!provider) return;
    const onAccounts = (value: unknown) => {
      const accounts = Array.isArray(value) ? value as string[] : [];
      setAccount(accounts[0] || "");
      if (!accounts[0]) setMessage("Not connected");
    };
    const onChain = (value: unknown) => setChainId(String(value));
    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, []);

  async function connect() {
    if (!window.ethereum) {
      setMessage("No injected wallet found. Open this dashboard in the Uniswap Wallet app's browser and try again.");
      return;
    }
    setBusy(true);
    setMessage("Waiting for wallet approval…");
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" }) as string[];
      const chain = await window.ethereum.request({ method: "eth_chainId" });
      setAccount(accounts?.[0] || "");
      setChainId(String(chain || ""));
      setMessage(accounts?.[0] ? "Connected · read-only" : "No account selected");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Wallet connection was cancelled or failed.");
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    setAccount("");
    setChainId("");
    setMessage("Disconnected in this dashboard");
  }

  const chainNames: Record<string, string> = {
    "0x1": "Ethereum",
    "0x2105": "Base",
    "0xa4b1": "Arbitrum",
    "0xa": "Optimism",
    "0x89": "Polygon",
  };

  return (
    <section className="wallet-card" aria-label="Uniswap wallet connection">
      <div className="wallet-copy">
        <p className="eyebrow">WALLET CONNECTION</p>
        <h2>Uniswap Wallet</h2>
        <p>{account ? `Address: ${shortAddress(account)} · ${chainNames[chainId] || (chainId ? `Chain ${parseInt(chainId, 16)}` : "Network unknown")}` : "Connect to read your public wallet address. No signature or transaction is requested."}</p>
        <small>{message}</small>
      </div>
      {account ? (
        <button className="wallet-button secondary" onClick={disconnect}>Disconnect</button>
      ) : (
        <button className="wallet-button" onClick={connect} disabled={busy}>{busy ? "Connecting…" : "Connect wallet"}</button>
      )}
      <p className="wallet-safety">Read-only connection. This dashboard never requests your recovery phrase, private key, token approval, or transaction signature.</p>
    </section>
  );
}
