import { createPublicClient, createWalletClient, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { frankenStyleNftAbi, type FusedTraitSet } from "@frankenstyle/shared";
import { destinationConfig, relayerConfig } from "./config.js";

const account = privateKeyToAccount(relayerConfig.privateKey);

const publicClient = createPublicClient({ chain: destinationConfig.chain, transport: http(destinationConfig.rpcUrl) });
const walletClient = createWalletClient({
  account,
  chain: destinationConfig.chain,
  transport: http(destinationConfig.rpcUrl),
});

/**
 * Checks whether this requestId was already minted on-chain — guards against the
 * relayer crashing between a confirmed completeFusion() tx and recording that fact
 * locally, which would otherwise make a retry call completeFusion() again, hit the
 * contract's RequestAlreadyProcessed revert, and burn through retries marking an
 * already-successful mint as permanently failed.
 */
export async function getExistingMint(requestId: Hex): Promise<bigint | null> {
  const processed = await publicClient.readContract({
    address: destinationConfig.frankenStyleNftAddress,
    abi: frankenStyleNftAbi,
    functionName: "processedRequests",
    args: [requestId],
  });
  if (!processed) return null;

  return publicClient.readContract({
    address: destinationConfig.frankenStyleNftAddress,
    abi: frankenStyleNftAbi,
    functionName: "requestIdToTokenId",
    args: [requestId],
  });
}

/**
 * Submits completeFusion() on Robinhood Chain. The user never signs or pays for this
 * tx — the relayer's account covers gas, which is what makes minting "gasless" from
 * the user's perspective per the spec.
 *
 * v1 sends this as a plain EOA transaction from the relayer's hot wallet. When
 * BUNDLER_RPC_URL/PAYMASTER_URL are configured, swap this for a UserOperation signed
 * by the relayer and submitted through the bundler, with the paymaster sponsoring gas
 * — that's a drop-in replacement for the body of this function, the caller (worker.ts)
 * doesn't need to change.
 */
export async function completeFusion(
  requestId: Hex,
  user: Address,
  traits: FusedTraitSet
): Promise<{ txHash: Hex; newTokenId: bigint }> {
  if (relayerConfig.bundlerRpcUrl || relayerConfig.paymasterUrl) {
    throw new Error(
      "ERC-4337 bundler/paymaster path is not implemented yet in this scaffold — unset " +
        "BUNDLER_RPC_URL/PAYMASTER_URL to use the direct EOA path, or implement the UserOperation flow here."
    );
  }

  const { request } = await publicClient.simulateContract({
    account,
    address: destinationConfig.frankenStyleNftAddress,
    abi: frankenStyleNftAbi,
    functionName: "completeFusion",
    args: [
      user,
      requestId,
      {
        traitTypes: traits.traitTypes,
        traitValues: traits.traitValues,
        sourceChainId: BigInt(traits.sourceChainId),
        parentCollections: traits.parentCollections,
        parentTokenIds: traits.parentTokenIds.map((id) => BigInt(id)),
      },
    ],
  });

  const txHash = await walletClient.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

  if (receipt.status !== "success") {
    throw new Error(`completeFusion tx reverted: ${txHash}`);
  }

  const newTokenId = await publicClient.readContract({
    address: destinationConfig.frankenStyleNftAddress,
    abi: frankenStyleNftAbi,
    functionName: "requestIdToTokenId",
    args: [requestId],
  });

  return { txHash, newTokenId };
}
