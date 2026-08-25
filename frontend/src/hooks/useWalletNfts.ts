import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";

export interface WalletNft {
  collection: Address;
  tokenId: string;
  name: string;
  image: string;
  /** Heuristic flag for "dead"/low-value NFTs (no floor price data, no recent activity). */
  likelyDead: boolean;
}

interface AlchemyNftResponse {
  ownedNfts: Array<{
    contract: { address: string; name?: string };
    tokenId: string;
    name?: string;
    image?: { cachedUrl?: string; originalUrl?: string };
    contractMetadata?: { openSeaMetadata?: { floorPrice?: number } };
  }>;
}

const ALCHEMY_BASE_URLS: Record<number, string> = {
  1: "https://eth-mainnet.g.alchemy.com/nft/v3",
  8453: "https://base-mainnet.g.alchemy.com/nft/v3",
  84532: "https://base-sepolia.g.alchemy.com/nft/v3",
  42161: "https://arb-mainnet.g.alchemy.com/nft/v3",
};

/**
 * Pulls the connected wallet's NFTs on a given chain via Alchemy's NFT API, per the
 * spec ("Alchemy NFT API works across most of these chains"). `likelyDead` is a
 * placeholder heuristic (no known floor price) to help the picker surface good fusion
 * candidates first — refine with real rarity/volume signals once collections are
 * indexed.
 */
export function useWalletNfts(owner: Address | undefined, chainId: number) {
  return useQuery<WalletNft[]>({
    queryKey: ["walletNfts", owner, chainId],
    enabled: Boolean(owner) && Boolean(ALCHEMY_BASE_URLS[chainId]),
    queryFn: async () => {
      const apiKey = import.meta.env.VITE_ALCHEMY_API_KEY;
      const base = ALCHEMY_BASE_URLS[chainId];
      const url = `${base}/${apiKey}/getNFTsForOwner?owner=${owner}&withMetadata=true&pageSize=100`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`Alchemy NFT API error: ${res.status}`);
      const data = (await res.json()) as AlchemyNftResponse;

      return data.ownedNfts.map((nft) => ({
        collection: nft.contract.address as Address,
        tokenId: nft.tokenId,
        name: nft.name || `${nft.contract.name ?? "Unknown"} #${nft.tokenId}`,
        image: nft.image?.cachedUrl || nft.image?.originalUrl || "",
        likelyDead: !nft.contractMetadata?.openSeaMetadata?.floorPrice,
      }));
    },
  });
}
