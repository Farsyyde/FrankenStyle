import pg from "pg";
import type { Address, Hex } from "viem";
import type { FusionJobRecord } from "@frankenstyle/shared";

const { Pool } = pg;

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/** Insert a newly observed FusionRequested event as a pending job. No-op if already seen. */
export async function insertPendingJob(params: {
  requestId: Hex;
  sourceChainId: number;
  user: Address;
  collections: Address[];
  tokenIds: string[];
}): Promise<boolean> {
  const result = await pool.query(
    `INSERT INTO fusion_jobs (request_id, source_chain_id, user_address, collections, token_ids)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (request_id) DO NOTHING`,
    [params.requestId, params.sourceChainId, params.user, params.collections, params.tokenIds]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getPendingJobs(maxAttempts: number, limit = 20): Promise<FusionJobRecord[]> {
  const result = await pool.query(
    `SELECT request_id AS "requestId", source_chain_id AS "sourceChainId", user_address AS "user",
            status, attempts, new_token_id AS "newTokenId", mint_tx_hash AS "mintTxHash", error,
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM fusion_jobs
     WHERE status IN ('pending', 'verified', 'minting') AND attempts < $1
     ORDER BY created_at ASC
     LIMIT $2`,
    [maxAttempts, limit]
  );
  return result.rows;
}

export async function updateJobStatus(
  requestId: Hex,
  status: FusionJobRecord["status"],
  fields: Partial<Pick<FusionJobRecord, "newTokenId" | "mintTxHash" | "error">> = {}
): Promise<void> {
  await pool.query(
    `UPDATE fusion_jobs
     SET status = $2, new_token_id = COALESCE($3, new_token_id), mint_tx_hash = COALESCE($4, mint_tx_hash),
         error = $5, updated_at = now()
     WHERE request_id = $1`,
    [requestId, status, fields.newTokenId ?? null, fields.mintTxHash ?? null, fields.error ?? null]
  );
}

/** Increments attempts and returns the new count, so the caller can decide retry vs. terminal failure. */
export async function incrementAttempts(requestId: Hex): Promise<number> {
  const result = await pool.query<{ attempts: number }>(
    `UPDATE fusion_jobs SET attempts = attempts + 1, updated_at = now() WHERE request_id = $1 RETURNING attempts`,
    [requestId]
  );
  return result.rows[0].attempts;
}
