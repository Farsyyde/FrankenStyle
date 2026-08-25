import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import type { Hex } from "viem";
import { frankenStyleNftAbi } from "@frankenstyle/shared";
import { robinhoodChainTestnet } from "../lib/wagmi";

export type FusionStage = "pending" | "completed";

export interface FusionStatus {
  stage: FusionStage;
  newTokenId?: string;
}

/**
 * Polls Robinhood Chain for `processedRequests(requestId)` / `requestIdToTokenId` after
 * the user's burn tx lands, so the UI can move from "pending" to the reveal animation
 * once the relayer's completeFusion() mint confirms. Simple poll for v1; swap for a
 * `watchContractEvent` subscription (or a relayer-pushed websocket) once one exists.
 */
export function useFusionStatus(requestId: Hex | undefined, nftAddress: `0x${string}` | undefined) {
  const [status, setStatus] = useState<FusionStatus>({ stage: "pending" });
  const client = usePublicClient({ chainId: robinhoodChainTestnet.id });

  useEffect(() => {
    if (!requestId || !nftAddress || !client) return;
    let cancelled = false;

    const poll = async () => {
      const processed = await client.readContract({
        address: nftAddress,
        abi: frankenStyleNftAbi,
        functionName: "processedRequests",
        args: [requestId],
      });

      if (processed && !cancelled) {
        const tokenId = await client.readContract({
          address: nftAddress,
          abi: frankenStyleNftAbi,
          functionName: "requestIdToTokenId",
          args: [requestId],
        });
        setStatus({ stage: "completed", newTokenId: tokenId.toString() });
      }
    };

    poll();
    const interval = setInterval(poll, 5_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [requestId, nftAddress, client]);

  return status;
}
