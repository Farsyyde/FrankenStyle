# FrankenStyle

NFT fusion platform: users burn/lock 2+ "dead" NFTs from a source EVM chain and mint a
new fused NFT into the FrankenStyle collection on Robinhood Chain. Burn-side gas is
paid by the user; mint-side gas is sponsored.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full system design, trust
assumptions, and what's implemented vs. still a stub in this scaffold.

## Layout

```
contracts/          Foundry project: BurnVault (source chains) + FrankenStyleNFT (Robinhood Chain)
packages/shared/     Shared TS types, contract ABIs, chain configs
services/indexer/    Trait indexer: crawls whitelisted collections, serves getTraits()
services/relayer/    Listens for burns, verifies them, derives fused traits, mints
services/renderer/   Serves tokenURI metadata + composited images
frontend/            React + wagmi + viem + RainbowKit fuse-flow UI
docs/                Architecture + trust-assumption docs
```

## Prerequisites

- Node.js 20+, [pnpm](https://pnpm.io) 10+
- [Foundry](https://book.getfoundry.sh/getting-started/installation) for the contracts
  (`curl -L https://foundry.paradigm.xyz | bash && foundryup`)
- Postgres (for the indexer and relayer)

## Getting started

```bash
pnpm install

# Contracts
cd contracts
git submodule update --init --recursive   # forge-std + OpenZeppelin, already vendored
forge test
cp .env.example .env                      # fill in RPC URLs + deployer key
forge script script/DeployBurnVault.s.sol:DeployBurnVault \
  --rpc-url base_sepolia --broadcast
forge script script/DeployFrankenStyleNFT.s.sol:DeployFrankenStyleNFT \
  --rpc-url robinhood_chain_testnet --broadcast

# Indexer
cd ../services/indexer
cp .env.example .env                      # fill in DATABASE_URL + RPC URLs
psql "$DATABASE_URL" -f src/schema.sql
# add real collections to src/collections.config.ts, then:
pnpm dev

# Relayer
cd ../relayer
cp .env.example .env                      # fill in deployed contract addresses + relayer key
psql "$DATABASE_URL" -f src/schema.sql
pnpm dev

# Renderer
cd ../renderer
cp .env.example .env
pnpm dev

# Frontend
cd ../../frontend
cp .env.example .env                      # fill in WalletConnect/Alchemy keys + contract addresses
pnpm dev
```

### Or with Docker Compose

Once each service's `.env` is filled in (`cp services/<name>/.env.example services/<name>/.env`),
`docker-compose.yml` runs Postgres plus the indexer/relayer/renderer with the schema
already applied on first boot:

```bash
docker compose up --build
```

The frontend isn't containerized (it's a static Vite app meant to be deployed to a
static host) — run it with `pnpm dev` as above, pointed at the compose services'
ports (4001/4002).

## Testing

```bash
pnpm -r typecheck   # all TS workspaces
pnpm test           # vitest unit tests (relayer fusion logic, indexer crawler helpers)
cd contracts && forge test
```

CI (`.github/workflows/ci.yml`) runs all three on every push/PR.

## Note on this scaffold

Foundry could not be installed in the sandbox this repo was scaffolded in (its install
script's host is blocked by that environment's network policy), so the contracts have
not been built/tested there. Run `forge test` yourself before deploying — see
`docs/ARCHITECTURE.md` for the full list of what's implemented vs. still a stub.
