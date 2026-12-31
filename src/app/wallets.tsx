"use client";
import { useState } from "react";
import { WalletCards } from "lucide-react";
import bs58 from "bs58";

type Network = "EVM" | "Solana";
type Links = Partial<Record<Network, string>>;
type SolProvider = {
  publicKey?: { toString(): string };
  connect(): Promise<{ publicKey: { toString(): string } } | void>;
  signMessage(
    bytes: Uint8Array,
  ): Promise<{ signature: Uint8Array } | Uint8Array>;
};
type Providers = {
  ethereum?: {
    request(args: { method: string; params?: string[] }): Promise<unknown>;
  };
  phantom?: { solana?: SolProvider };
  solflare?: SolProvider;
};
async function request(
  action: string,
  network: Network,
  fields: Record<string, string> = {},
) {
  const response = await fetch("/api/wallet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, network, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
async function evm() {
  const provider = (window as Window & Providers).ethereum;
  if (!provider) throw Error("Enable an EVM wallet in this browser.");
  if ((await provider.request({ method: "eth_chainId" })) !== "0x7a69")
    throw Error("Select local EVM chain 31337 in your wallet.");
  return provider;
}
async function sign(network: Network, brand: string) {
  if (network === "EVM") {
    const provider = await evm();
    const addresses = await provider.request({ method: "eth_requestAccounts" });
    if (!Array.isArray(addresses) || !addresses.length)
      throw Error("Select a wallet account.");
    const address = addresses[0];
    const { message } = await request("challenge", network, { address });
    const hex = Array.from(new TextEncoder().encode(message), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const signature = await provider.request({
      method: "personal_sign",
      params: ["0x" + hex, address],
    });
    if (typeof signature !== "string") throw Error("No signature received.");
    await evm();
    return signature;
  }
  const providers = window as Window & Providers;
  const provider =
    brand === "Phantom" ? providers.phantom?.solana : providers.solflare;
  if (!provider) throw Error("Enable " + brand + " in this browser.");
  const connection = await provider.connect();
  const address = (connection?.publicKey ?? provider.publicKey)?.toString();
  if (!address) throw Error("Select a wallet account.");
  const { message } = await request("challenge", network, { address });
  const signed = await provider.signMessage(new TextEncoder().encode(message));
  return bs58.encode("signature" in signed ? signed.signature : signed);
}
export default function Wallets({ initial }: { initial: Links }) {
  const [links, setLinks] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function act(network: Network, action: string) {
    setBusy(true);
    setNotice("Working…");
    try {
      const address = links[network];
      if (!address) {
        const signature = await sign(network, action);
        const result = await request("verify", network, { signature });
        setLinks({ ...links, [network]: result.address });
        setNotice("Wallet linked.");
      } else if (action === "Unlink") {
        await request("unlink", network);
        setLinks({ ...links, [network]: undefined });
        setNotice(
          "Unlinked from Voyara. Browser permissions are managed in your wallet.",
        );
      } else {
        const result =
          network === "Solana"
            ? (
                await request(
                  action === "Devnet balance" ? "devnetBalance" : "balance",
                  network,
                )
              ).lamports
            : await (
                await evm()
              ).request({
                method: "eth_getBalance",
                params: [address, "latest"],
              });
        const units = BigInt(result);
        const scale = network === "Solana" ? 9 : 18;
        const digits = units.toString().padStart(scale + 1, "0");
        setNotice(
          digits.slice(0, -scale) +
            "." +
            (digits.slice(-scale).replace(/0+$/, "") || "0") +
            (network === "Solana"
              ? action === "Devnet balance"
                ? " Devnet SOL"
                : " test SOL"
              : " test ETH"),
        );
      }
    } catch (e) {
      setNotice(
        (e as { code?: number })?.code === 4001
          ? "Request cancelled."
          : e instanceof Error
            ? e.message
            : "Wallet unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="wallet-panel">
      <h2>
        <WalletCards /> Wallets
      </h2>
      <p>
        Local testing only. Linking proves ownership with a signed message.
        Never enter a recovery phrase here.
      </p>
      {(["EVM", "Solana"] as const).map((network) => (
        <div key={network} className="entry">
          <b>{network}</b>
          {links[network] && <p>{links[network]}</p>}
          {network === "Solana" && links[network] && (
            <p>
              Balance uses the local validator. Devnet balance shares your
              linked public address with Solana’s public Devnet RPC for a
              read-only check. Local NFTs stay in LiteSVM.
            </p>
          )}
          <div className="wallet-actions">
            {(links[network]
              ? network === "Solana"
                ? ["Balance", "Devnet balance", "Unlink"]
                : ["Balance", "Unlink"]
              : network === "EVM"
                ? ["Connect EVM"]
                : ["Phantom", "Solflare"]
            ).map((action) => (
              <button
                type="button"
                className="v-button"
                disabled={busy}
                key={action}
                onClick={() => act(network, action)}
              >
                {action}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p role="status">{notice}</p>
    </section>
  );
}
