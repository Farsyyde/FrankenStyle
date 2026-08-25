import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { NftPicker } from "./components/NftPicker";
import { FuseFlow } from "./components/FuseFlow";
import { Gallery } from "./components/Gallery";
import { configuredSourceChains } from "./lib/sourceChains";
import type { WalletNft } from "./hooks/useWalletNfts";

type Tab = "fuse" | "gallery";

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<Tab>("fuse");
  const [selected, setSelected] = useState<WalletNft[]>([]);
  const [sourceChainId, setSourceChainId] = useState(configuredSourceChains[0]?.chain.id);

  const sourceChain = configuredSourceChains.find((c) => c.chain.id === sourceChainId);

  function toggle(nft: WalletNft) {
    setSelected((prev) =>
      prev.some((s) => s.collection === nft.collection && s.tokenId === nft.tokenId)
        ? prev.filter((s) => !(s.collection === nft.collection && s.tokenId === nft.tokenId))
        : [...prev, nft]
    );
  }

  function resetSelection() {
    setSelected([]);
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>FrankenStyle</h1>
        <ConnectButton />
      </header>

      <nav className="app__tabs">
        <button
          type="button"
          className={tab === "fuse" ? "app__tab app__tab--active" : "app__tab"}
          onClick={() => setTab("fuse")}
        >
          Fuse
        </button>
        <button
          type="button"
          className={tab === "gallery" ? "app__tab app__tab--active" : "app__tab"}
          onClick={() => setTab("gallery")}
        >
          My FrankenStyle NFTs
        </button>
      </nav>

      <main>
        {tab === "gallery" ? (
          <Gallery owner={address} />
        ) : (
          <>
            <p className="app__intro">
              Select 2 or more NFTs from your wallet to burn and fuse into a new FrankenStyle NFT on
              Robinhood Chain. Minting is gasless — you only pay gas for the burn.
            </p>

            {configuredSourceChains.length === 0 ? (
              <p role="alert">
                No source chain is configured. Set at least one VITE_BURN_VAULT_ADDRESS_* env var — see
                frontend/.env.example.
              </p>
            ) : (
              <>
                {configuredSourceChains.length > 1 && (
                  <label className="app__chain-select">
                    Fuse from
                    <select
                      value={sourceChainId}
                      onChange={(e) => {
                        setSourceChainId(Number(e.target.value));
                        resetSelection();
                      }}
                    >
                      {configuredSourceChains.map((c) => (
                        <option key={c.chain.id} value={c.chain.id}>
                          {c.chain.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {selected.length < 2 ? (
                  <NftPicker
                    owner={address}
                    chainId={sourceChain?.chain.id ?? 0}
                    selected={selected}
                    onToggle={toggle}
                  />
                ) : (
                  <FuseFlow
                    selected={selected}
                    burnVaultAddress={sourceChain?.burnVaultAddress}
                    onReset={resetSelection}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
