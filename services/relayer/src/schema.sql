-- Relayer idempotency/audit log. Applied manually: psql "$DATABASE_URL" -f src/schema.sql
-- The requestId primary key is what actually prevents double-minting; this table is the
-- relayer's local view, the source-of-truth check is still processedRequests() on-chain.

CREATE TABLE IF NOT EXISTS fusion_jobs (
    request_id      TEXT PRIMARY KEY,
    source_chain_id INTEGER NOT NULL,
    user_address    TEXT NOT NULL,
    collections     TEXT[] NOT NULL,
    token_ids       TEXT[] NOT NULL,
    status          TEXT NOT NULL DEFAULT 'pending', -- pending | verified | minting | completed | failed
    attempts        INTEGER NOT NULL DEFAULT 0,
    new_token_id    TEXT,
    mint_tx_hash    TEXT,
    error           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fusion_jobs_status ON fusion_jobs (status);
