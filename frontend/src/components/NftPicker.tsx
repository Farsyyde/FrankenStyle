import type { Address } from "viem";
import { useWalletNfts, type WalletNft } from "../hooks/useWalletNfts";

interface NftPickerProps {
  owner: Address | undefined;
  chainId: number;
  selected: WalletNft[];
  onToggle: (nft: WalletNft) => void;
}

/** Grid of the connected wallet's NFTs on the active source chain, dead/low-value ones flagged. */
export function NftPicker({ owner, chainId, selected, onToggle }: NftPickerProps) {
  const { data: nfts, isLoading, error } = useWalletNfts(owner, chainId);

  if (!owner) return <p>Connect your wallet to see your NFTs.</p>;
  if (isLoading) return <p>Loading NFTs…</p>;
  if (error) return <p role="alert">Failed to load NFTs: {(error as Error).message}</p>;
  if (!nfts?.length) return <p>No NFTs found on this chain.</p>;

  const isSelected = (nft: WalletNft) =>
    selected.some((s) => s.collection === nft.collection && s.tokenId === nft.tokenId);

  return (
    <div className="nft-grid">
      {nfts.map((nft) => (
        <button
          key={`${nft.collection}-${nft.tokenId}`}
          type="button"
          className={`nft-card ${isSelected(nft) ? "nft-card--selected" : ""}`}
          onClick={() => onToggle(nft)}
        >
          {nft.image ? <img src={nft.image} alt={nft.name} loading="lazy" /> : <div className="nft-card__placeholder" />}
          <span className="nft-card__name">{nft.name}</span>
          {nft.likelyDead && <span className="nft-card__badge">Dead?</span>}
        </button>
      ))}
    </div>
  );
}
