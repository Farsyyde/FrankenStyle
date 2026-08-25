import type { Address, Hex } from "viem";
import type { FusionJobRecord } from "@frankenstyle/shared";
import type { SourceChainRuntimeConfig } from "./config.js";
import { relayerConfig } from "./config.js";
import { getPendingJobs, incrementAttempts, pool, updateJobStatus } from "./db.js";
import { verifyBurn } from "./verifyBurn.js";
import { deriveFusedTraits, fetchParentTraits } from "./fusion.js";
import { completeFusion, getExistingMint } from "./mint.js";
import { markSourceChainCompleted } from "./finalizeSourceChain.js";

/**
 * Processes fusion_jobs one at a time: verify the burn on its source chain, pull
 * parent traits from the indexer, derive the fused trait set, and mint. Each step
 * persists status so a crash mid-job resumes cleanly instead of silently dropping
 * the request or double-minting (completeFusion is additionally idempotent on-chain
 * via `processedRequests`).
 */
export async function processJobs(sourceChains: Map<number, SourceChainRuntimeConfig>): Promise<void> {
  const jobs = await getPendingJobs(relayerConfig.maxMintAttempts);

  for (const job of jobs) {
    await processJob(job, sourceChains).catch(async (err) => {
      const message = String(err?.message ?? err);
      const attempts = await incrementAttempts(job.requestId);

      if (attempts < relayerConfig.maxMintAttempts) {
        // Reset to 'pending' rather than leaving whatever step failed: re-verifying and
        // re-fetching traits is cheap and idempotent, and this guarantees the next sweep
        // (getPendingJobs only selects pending/verified/minting) actually picks it back up.
        console.warn(`[worker] job ${job.requestId} failed (attempt ${attempts}), will retry:`, err);
        await updateJobStatus(job.requestId, "pending", { error: message });
      } else {
        console.error(`[worker] job ${job.requestId} failed permanently after ${attempts} attempts:`, err);
        await updateJobStatus(job.requestId, "failed", { error: message });
      }
    });
  }
}

async function processJob(job: FusionJobRecord, sourceChains: Map<number, SourceChainRuntimeConfig>): Promise<void> {
  const sourceChain = sourceChains.get(job.sourceChainId);
  if (!sourceChain) throw new Error(`No source chain config for chainId ${job.sourceChainId}`);

  // FusionJobRecord doesn't carry the parent collections/tokenIds, so re-read them.
  const raw = await pool.query<{ collections: string[]; token_ids: string[] }>(
    `SELECT collections, token_ids FROM fusion_jobs WHERE request_id = $1`,
    [job.requestId]
  );
  const { collections, token_ids: tokenIds } = raw.rows[0];

  if (job.status === "pending") {
    const verified = await verifyBurn(sourceChain, job.requestId, {
      user: job.user,
      collections: collections as Address[],
      tokenIds,
    });
    if (!verified) {
      throw new Error("Burn could not be verified on-chain (not locked, or event/state mismatch)");
    }
    await updateJobStatus(job.requestId, "verified");
  }

  await updateJobStatus(job.requestId, "minting");

  const existingTokenId = await getExistingMint(job.requestId as Hex);
  let txHash: Hex | undefined;
  let newTokenId: bigint;

  if (existingTokenId !== null) {
    newTokenId = existingTokenId;
    console.log(
      `[worker] requestId=${job.requestId} was already minted on-chain (tokenId=${newTokenId}) — ` +
        `reconciling local state without re-minting.`
    );
  } else {
    const parentTraits = await fetchParentTraits(
      relayerConfig.indexerUrl,
      collections.map((collection, i) => ({
        chainId: job.sourceChainId,
        collection: collection as Address,
        tokenId: tokenIds[i],
      }))
    );
    const fusedTraits = deriveFusedTraits(parentTraits);
    ({ txHash, newTokenId } = await completeFusion(job.requestId as Hex, job.user, fusedTraits));
    console.log(`[worker] completed requestId=${job.requestId} -> tokenId=${newTokenId} (tx ${txHash})`);
  }

  await updateJobStatus(job.requestId, "completed", {
    mintTxHash: txHash,
    newTokenId: newTokenId.toString(),
  });

  await markSourceChainCompleted(sourceChain, job.requestId as Hex).catch((err) => {
    console.warn(
      `[worker] mint for ${job.requestId} succeeded but markCompleted() on the source chain failed ` +
        `(locked NFTs remain reclaimable by the BurnVault owner until this is retried manually):`,
      err
    );
  });
}
