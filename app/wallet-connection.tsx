"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  enable?: () => Promise<string[]>;
  connect?: () => Promise<void>;
  disconnect?: () => Promise<void>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window { ethereum?: EthereumProvider }
}

const EXPECTED_WALLET = "0x5b82797F666D9aAc0b69025362eA80c1e7D3D6a7";

function shortAddress(address: string) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}

export default function WalletConnection() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Not connected");
  const [provider, setProvider] = useState<EthereumProvider | null>(null);
  const [wcUri, setWcUri] = useState("");

  useEffect(() => {
    const active = provider || window.ethereum;
    if (!active) return;
    const onAccounts = (value: unknown) => {
      const accounts = Array.isArray(value) ? value as string[] : [];
      setAccount(accounts[0] || "");
      if (!accounts[0]) setMessage("Wallet disconnected");
      else setMessage(accounts[0].toLowerCase() === EXPECTED_WALLET.toLowerCase()
        ? "Connected · address matches · read-only"
        : "Connected, but this is not the expected wallet address.");
    };
    const onChain = (value: unknown) => setChainId(String(value));
    active.on?.("accountsChanged", onAccounts);
    active.on?.("chainChanged", onChain);
    active.on?.("disconnect", () => { setAccount(""); setChainId(""); setMessage("Wallet disconnected"); });
    return () => {
      active.removeListener?.("accountsChanged", onAccounts);
      active.removeListener?.("chainChanged", onChain);
    };
  }, [provider]);

  async function connect() {
    setBusy(true);
    setMessage("Opening secure wallet connection…");
    try {
      let active = window.ethereum;
      if (!active) {
        const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
        if (!projectId) {
          setMessage("WalletConnect is ready to configure, but the app's WalletConnect Project ID is missing. Add NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID in Vercel.");
          return;
        }
        const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
        active = await EthereumProvider.init({
          projectId,
          chains: [1],
          optionalChains: [1],
          showQrModal: false,
          methods: ["eth_accounts", "eth_requestAccounts", "eth_chainId"],
          events: ["accountsChanged", "chainChanged"],
          metadata: {
            name: "Liquidity Pool Monitor",
            description: "Read-only liquidity pool research dashboard",
            url: "https://liquidity-pool-monitor-ten.vercel.app",
            icons: ["https://liquidity-pool-monitor-ten.vercel.app/favicon.ico"]
          }
        }) as unknown as EthereumProvider;
        active.on?.("display_uri", (uri: unknown) => {
          const value = String(uri || "");
          if (value) {
            setWcUri(value);
            setBusy(false);
            setMessage("QR code ready. Scan it with Uniswap Wallet on your other phone.");
          }
        });
        setProvider(active);
      }
      setProvider(active);
      setMessage("Starting WalletConnect pairing. Waiting for secure QR code…");
      if (active.connect) {
        await Promise.race([
          active.connect(),
          new Promise((_, reject) => setTimeout(() => reject(new Error("No WalletConnect QR was generated within 30 seconds. Retry once; if it repeats, the project configuration or provider initialization needs checking.")), 90000))
        ]);
      }
      const accounts = (await active.request({ method: "eth_accounts" })) as string[];
      const chain = await active.request({ method: "eth_chainId" });
      const address = accounts?.[0] || "";
      setAccount(address);
      setWcUri("");
      setChainId(String(chain || ""));
      setMessage(address
        ? (address.toLowerCase() === EXPECTED_WALLET.toLowerCase()
          ? "Connected · address matches · read-only"
          : "Connected, but this is not the expected wallet address. Check the selected account in Uniswap Wallet.")
        : "No account was returned. Approve the connection in your wallet.");
    } catch (error) {
      setMessage(error instanceof Error ? `Connection issue: ${error.message}` : "Wallet connection was cancelled or failed. Close the wallet selector and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    try { await provider?.disconnect?.(); } catch { /* local disconnect still clears the display */ }
    setAccount("");
    setWcUri("");
    setChainId("");
    setMessage("Disconnected");
  }

  const chainNames: Record<string, string> = {
    "0x1": "Ethereum", "0x2105": "Base", "0xa4b1": "Arbitrum",
    "0xa": "Optimism", "0x89": "Polygon",
  };

  return (
    <section className="wallet-card" aria-label="Uniswap wallet connection">
      <div className="wallet-copy">
        <p className="eyebrow">WALLET CONNECTION</p>
        <h2>Uniswap Wallet</h2>
        <p>{account
          ? `Address: ${shortAddress(account)} · ${chainNames[chainId] || (chainId ? `Chain ${parseInt(chainId, 16)}` : "Network unknown")}`
          : `Expected wallet: ${shortAddress(EXPECTED_WALLET)}. Connect using your wallet browser or WalletConnect pairing.`}</p>
        <small>{message}</small>
      </div>
      {account
        ? <button className="wallet-button secondary" onClick={disconnect}>Disconnect</button>
        : <button className="wallet-button" onClick={connect} disabled={busy}>{busy ? "Connecting…" : "Connect wallet"}</button>}
      {wcUri ? <div className="wallet-qr"><strong>Scan with Uniswap Wallet</strong><QRCodeSVG value={wcUri} size={220} level="M" /><small>Open Uniswap Wallet on another device, tap Scan, and scan this code. Keep this page open until approval completes.</small></div> : null}
      <p className="wallet-safety">Read-only connection: the dashboard requests account and network access only. It does not request a recovery phrase, private key, token approval, or transaction signature.</p>
    </section>
  );
}
