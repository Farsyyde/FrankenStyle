import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { burnVaultAbi } from "@frankenstyle/shared";
import type { SourceChainRuntimeConfig } from "./config.js";
import { relayerConfig } from "./config.js";

const account = privateKeyToAccount(relayerConfig.privateKey);

/**
 * Calls BurnVault.markCompleted() on the source chain once the destination-chain mint
 * has confirmed, so the locked NFTs can no longer be reclaimed for this request. This
 * is a best-effort cleanup step, not a correctness requirement: the mint itself is
 * already final and idempotent (`processedRequests` on FrankenStyleNFT), so a failure
 * here is logged and swallowed rather than retried as part of the mint job — retrying
 * would risk the job being reprocessed for no reason once it's already completed.
 */
export async function markSourceChainCompleted(
  sourceChain: SourceChainRuntimeConfig,
  requestId: Hex
): Promise<void> {
  const publicClient = createPublicClient({ chain: sourceChain.chain, transport: http(sourceChain.rpcUrl) });
  const walletClient = createWalletClient({ account, chain: sourceChain.chain, transport: http(sourceChain.rpcUrl) });

  const { request } = await publicClient.simulateContract({
    account,
    address: sourceChain.burnVaultAddress,
    abi: burnVaultAbi,
    functionName: "markCompleted",
    args: [requestId],
  });

  const txHash = await walletClient.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash: txHash });
}
