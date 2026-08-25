import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import type { Address } from "viem";
import { frankenStyleNftAbi, type Erc721Metadata } from "@frankenstyle/shared";
import { robinhoodChainTestnet } from "../lib/wagmi";

export interface MyFrankenStyleToken {
  tokenId: string;
  metadata: Erc721Metadata;
}

const RENDERER_URL = import.meta.env.VITE_RENDERER_URL || "http://localhost:4002";
const FRANKEN_STYLE_NFT_ADDRESS = import.meta.env.VITE_FRANKEN_STYLE_NFT_ADDRESS as Address | undefined;
// Bounds the getLogs scan to post-deployment blocks — most RPC providers cap how many
// blocks a single eth_getLogs call can span, so scanning from genesis (0n) will start
// failing once the chain has enough history. Set this to the FrankenStyleNFT
// deployment block once it's deployed.
const DEPLOY_BLOCK = BigInt(import.meta.env.VITE_FRANKEN_STYLE_NFT_DEPLOY_BLOCK || 0);

/**
 * Finds the caller's FrankenStyle tokens by scanning `FusionCompleted` logs for their
 * address, then fetching each token's metadata from the renderer. This tracks who a
 * token was *minted to*, not current ownership (a transferred-away token would still
 * show up) — good enough for a "your fusions" gallery in v1; swap for a subgraph or
 * `ownerOf` re-check per token if that distinction starts to matter.
 */
export function useMyFrankenStyleTokens(owner: Address | undefined) {
  const client = usePublicClient({ chainId: robinhoodChainTestnet.id });

  return useQuery<MyFrankenStyleToken[]>({
    queryKey: ["myFrankenStyleTokens", owner],
    enabled: Boolean(owner) && Boolean(client) && Boolean(FRANKEN_STYLE_NFT_ADDRESS),
    queryFn: async () => {
      if (!client || !owner || !FRANKEN_STYLE_NFT_ADDRESS) return [];

      const logs = await client.getContractEvents({
        address: FRANKEN_STYLE_NFT_ADDRESS,
        abi: frankenStyleNftAbi,
        eventName: "FusionCompleted",
        args: { user: owner },
        fromBlock: DEPLOY_BLOCK,
        toBlock: "latest",
      });

      const tokenIds = [...new Set(logs.map((log) => log.args.newTokenId).filter((id): id is bigint => id !== undefined))];

      const tokens = await Promise.all(
        tokenIds.map(async (tokenId) => {
          const res = await fetch(`${RENDERER_URL}/metadata/${tokenId}`);
          if (!res.ok) return null;
          const metadata = (await res.json()) as Erc721Metadata;
          return { tokenId: tokenId.toString(), metadata };
        })
      );

      return tokens.filter((t): t is MyFrankenStyleToken => t !== null);
    },
  });
}
