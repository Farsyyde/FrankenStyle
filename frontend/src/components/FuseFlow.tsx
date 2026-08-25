import { useEffect, useMemo, useState } from "react";
import type { Address, Hex } from "viem";
import { decodeEventLog, erc721Abi } from "viem";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { burnVaultAbi } from "@frankenstyle/shared";
import type { WalletNft } from "../hooks/useWalletNfts";
import { useFusionStatus } from "../hooks/useFusionStatus";

type Stage = "select" | "approving" | "burning" | "pending" | "completed" | "error";

const FRANKEN_STYLE_NFT_ADDRESS = import.meta.env.VITE_FRANKEN_STYLE_NFT_ADDRESS as Address | undefined;
const OPENSEA_BASE_URL = import.meta.env.VITE_OPENSEA_BASE_URL || undefined;

interface FuseFlowProps {
  selected: WalletNft[];
  burnVaultAddress: Address | undefined;
  onReset: () => void;
}

/** Drives the burn -> lock -> mint flow once 2+ NFTs are selected. */
export function FuseFlow({ selected, burnVaultAddress, onReset }: FuseFlowProps) {
  const [stage, setStage] = useState<Stage>("select");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [requestId, setRequestId] = useState<Hex>();

  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  const canFuse = selected.length >= 2 && Boolean(address) && Boolean(burnVaultAddress);
  const uniqueCollections = useMemo(() => [...new Set(selected.map((s) => s.collection))], [selected]);

  const status = useFusionStatus(requestId, FRANKEN_STYLE_NFT_ADDRESS);

  async function handleFuse() {
    if (!walletClient || !publicClient || !address || !burnVaultAddress) return;

    try {
      setStage("approving");
      for (const collection of uniqueCollections) {
        const isApproved = await publicClient.readContract({
          address: collection,
          abi: erc721Abi,
          functionName: "isApprovedForAll",
          args: [address, burnVaultAddress],
        });
        if (isApproved) continue;

        const approveHash = await walletClient.writeContract({
          address: collection,
          abi: erc721Abi,
          functionName: "setApprovalForAll",
          args: [burnVaultAddress, true],
        });
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      setStage("burning");
      const burnHash = await walletClient.writeContract({
        address: burnVaultAddress,
        abi: burnVaultAbi,
        functionName: "burnForFusion",
        args: [selected.map((s) => s.collection), selected.map((s) => BigInt(s.tokenId))],
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: burnHash });

      const fusionLog = receipt.logs
        .map((log) => {
          try {
            return decodeEventLog({ abi: burnVaultAbi, data: log.data, topics: log.topics });
          } catch {
            return null;
          }
        })
        .find((decoded) => decoded?.eventName === "FusionRequested");

      if (!fusionLog || fusionLog.eventName !== "FusionRequested") {
        throw new Error("Burn succeeded but FusionRequested event was not found in the receipt");
      }

      setRequestId(fusionLog.args.requestId);
      setStage("pending");
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setStage("error");
    }
  }

  useEffect(() => {
    if (status.stage === "completed" && stage !== "completed") {
      setStage("completed");
    }
  }, [status.stage, stage]);

  return (
    <div className="fuse-flow">
      <h3>Fuse {selected.length} NFTs</h3>
      <ul>
        {selected.map((nft) => (
          <li key={`${nft.collection}-${nft.tokenId}`}>{nft.name}</li>
        ))}
      </ul>

      {stage === "select" && (
        <button type="button" disabled={!canFuse} onClick={handleFuse}>
          Fuse
        </button>
      )}
      {stage === "approving" && <p>Approving NFT transfers…</p>}
      {stage === "burning" && <p>Locking NFTs on-chain…</p>}
      {stage === "pending" && <p>Fusion requested — waiting for the mint on Robinhood Chain…</p>}
      {stage === "completed" && (
        <div className="fuse-flow__reveal">
          <p>🎉 Your FrankenStyle NFT #{status.newTokenId} has been minted!</p>
          {OPENSEA_BASE_URL && FRANKEN_STYLE_NFT_ADDRESS && (
            <a
              href={`${OPENSEA_BASE_URL}/${FRANKEN_STYLE_NFT_ADDRESS}/${status.newTokenId}`}
              target="_blank"
              rel="noreferrer"
            >
              View on OpenSea
            </a>
          )}
          <button type="button" onClick={onReset}>
            Fuse more
          </button>
        </div>
      )}
      {stage === "error" && (
        <div role="alert">
          <p>Something went wrong: {errorMessage}</p>
          <button type="button" onClick={() => setStage("select")}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
