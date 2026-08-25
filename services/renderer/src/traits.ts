import { createPublicClient, http } from "viem";
import { frankenStyleNftAbi, robinhoodChainTestnet } from "@frankenstyle/shared";

const client = createPublicClient({
  chain: robinhoodChainTestnet,
  transport: http(process.env.ROBINHOOD_CHAIN_TESTNET_RPC_URL),
});

const nftAddress = process.env.FRANKEN_STYLE_NFT_ADDRESS as `0x${string}` | undefined;

export interface TokenTraits {
  traitTypes: string[];
  traitValues: string[];
}

export async function getOnChainTraits(tokenId: bigint): Promise<TokenTraits> {
  if (!nftAddress) throw new Error("FRANKEN_STYLE_NFT_ADDRESS is not configured");

  const traits = await client.readContract({
    address: nftAddress,
    abi: frankenStyleNftAbi,
    functionName: "getTraits",
    args: [tokenId],
  });

  return { traitTypes: [...traits.traitTypes], traitValues: [...traits.traitValues] };
}
