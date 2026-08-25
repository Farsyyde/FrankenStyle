import { createPublicClient, http } from "viem";
import { burnVaultAbi } from "@frankenstyle/shared";
import type { SourceChainRuntimeConfig } from "./config.js";
import { insertPendingJob } from "./db.js";

/**
 * Watches `FusionRequested` on a single source chain's BurnVault and inserts each
 * event as a pending job. Uses polling (not websockets) so this works against any
 * RPC provider, per the spec's "Alchemy/Infura webhooks or viem event polling" note.
 * Polling also means idempotent re-delivery is expected, not exceptional — that's
 * why insertPendingJob is an upsert-style `ON CONFLICT DO NOTHING`.
 */
export function startListener(config: SourceChainRuntimeConfig): () => void {
  const client = createPublicClient({ chain: config.chain, transport: http(config.rpcUrl) });

  const unwatch = client.watchContractEvent({
    address: config.burnVaultAddress,
    abi: burnVaultAbi,
    eventName: "FusionRequested",
    poll: true,
    pollingInterval: 4_000,
    onLogs: async (logs) => {
      for (const log of logs) {
        const { user, collections, tokenIds, requestId } = log.args;
        if (!user || !collections || !tokenIds || !requestId) continue;

        const inserted = await insertPendingJob({
          requestId,
          sourceChainId: config.chain.id,
          user,
          collections: [...collections],
          tokenIds: tokenIds.map((id) => id.toString()),
        });

        if (inserted) {
          console.log(
            `[listener:${config.chain.name}] new FusionRequested requestId=${requestId} user=${user}`
          );
        }
      }
    },
    onError: (err) => {
      console.error(`[listener:${config.chain.name}] watch error:`, err);
    },
  });

  console.log(`[listener:${config.chain.name}] watching BurnVault at ${config.burnVaultAddress}`);
  return unwatch;
}
