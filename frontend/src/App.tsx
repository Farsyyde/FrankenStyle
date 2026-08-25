import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { NftPicker } from "./components/NftPicker";
import { FuseFlow } from "./components/FuseFlow";
import type { WalletNft } from "./hooks/useWalletNfts";

export default function App() {
  const { address } = useAccount();
  const [selected, setSelected] = useState<WalletNft[]>([]);

  function toggle(nft: WalletNft) {
    setSelected((prev) =>
      prev.some((s) => s.collection === nft.collection && s.tokenId === nft.tokenId)
        ? prev.filter((s) => !(s.collection === nft.collection && s.tokenId === nft.tokenId))
        : [...prev, nft]
    );
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>FrankenStyle</h1>
        <ConnectButton />
      </header>

      <main>
        <p className="app__intro">
          Select 2 or more NFTs from your wallet to burn and fuse into a new FrankenStyle NFT on
          Robinhood Chain. Minting is gasless — you only pay gas for the burn.
        </p>

        {selected.length < 2 ? (
          <NftPicker owner={address} chainId={baseSepolia.id} selected={selected} onToggle={toggle} />
        ) : (
          <FuseFlow selected={selected} onReset={() => setSelected([])} />
        )}
      </main>
    </div>
  );
}
