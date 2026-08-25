import type { Address } from "viem";
import { useMyFrankenStyleTokens } from "../hooks/useMyFrankenStyleTokens";
import { resolveIpfsUri } from "../lib/ipfs";

interface GalleryProps {
  owner: Address | undefined;
}

/** Simple grid of the connected wallet's minted FrankenStyle NFTs. */
export function Gallery({ owner }: GalleryProps) {
  const { data: tokens, isLoading, error } = useMyFrankenStyleTokens(owner);

  if (!owner) return <p>Connect your wallet to see your FrankenStyle NFTs.</p>;
  if (isLoading) return <p>Loading your FrankenStyle NFTs…</p>;
  if (error) return <p role="alert">Failed to load your FrankenStyle NFTs: {(error as Error).message}</p>;
  if (!tokens?.length) return <p>No FrankenStyle NFTs yet — fuse some NFTs to get started.</p>;

  return (
    <div className="nft-grid">
      {tokens.map((token) => (
        <div key={token.tokenId} className="nft-card">
          <img src={resolveIpfsUri(token.metadata.image)} alt={token.metadata.name} loading="lazy" />
          <span className="nft-card__name">{token.metadata.name}</span>
        </div>
      ))}
    </div>
  );
}
