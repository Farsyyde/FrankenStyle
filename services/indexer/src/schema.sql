-- FrankenStyle trait indexer schema.
-- Applied manually for the v1 scaffold: psql "$DATABASE_URL" -f src/schema.sql

CREATE TABLE IF NOT EXISTS collections (
    chain_id        INTEGER NOT NULL,
    address         TEXT NOT NULL,
    name            TEXT,
    total_supply    INTEGER,
    last_crawled_at TIMESTAMPTZ,
    PRIMARY KEY (chain_id, address)
);

CREATE TABLE IF NOT EXISTS tokens (
    chain_id     INTEGER NOT NULL,
    collection   TEXT NOT NULL,
    token_id     TEXT NOT NULL,
    token_uri    TEXT,
    metadata     JSONB,
    fetched_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (chain_id, collection, token_id),
    FOREIGN KEY (chain_id, collection) REFERENCES collections (chain_id, address) ON DELETE CASCADE
);

-- Denormalized trait rows power both getTraits() lookups and rarity computation
-- (rarity = count(*) for a trait_type/value pair / collection total_supply).
CREATE TABLE IF NOT EXISTS traits (
    chain_id    INTEGER NOT NULL,
    collection  TEXT NOT NULL,
    token_id    TEXT NOT NULL,
    trait_type  TEXT NOT NULL,
    value       TEXT NOT NULL,
    FOREIGN KEY (chain_id, collection, token_id)
        REFERENCES tokens (chain_id, collection, token_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_traits_lookup ON traits (chain_id, collection, token_id);
CREATE INDEX IF NOT EXISTS idx_traits_rarity ON traits (chain_id, collection, trait_type, value);
