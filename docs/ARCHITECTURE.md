# FrankenStyle Architecture

NFT fusion platform: burn/lock 2+ "dead" NFTs from a source EVM chain, mint a new fused
NFT into the FrankenStyle collection on Robinhood Chain. Burn-side gas is paid by the
user; mint-side gas is sponsored.

```
[User Wallet] --burn/lock--> [BurnVault (source chain)]
                                       |
                                (emits FusionRequested)
                                       |
                              [Relayer Service (off-chain)]
                                       |
                         (verifies burn, computes fused traits
                          via the Trait Indexer)
                                       |
                                       v
                    [FrankenStyleNFT (Robinhood Chain)]
                                       |
                                (mints new ERC-721)
                                       |
                                       v
                              [Renderer serves metadata/image]
```

## Components

| Component | Location | Chain |
|---|---|---|
| BurnVault | `contracts/src/BurnVault.sol` | Each source chain (Base, Ethereum, Arbitrum) |
| FrankenStyleNFT | `contracts/src/FrankenStyleNFT.sol` | Robinhood Chain |
| Trait Indexer | `services/indexer` | off-chain, Postgres-backed |
| Relayer | `services/relayer` | off-chain, Node/TS |
| Renderer | `services/renderer` | off-chain, Node/TS |
| Frontend | `frontend` | React + wagmi + viem + RainbowKit |
| Shared types/ABIs | `packages/shared` | used by relayer, indexer, renderer, frontend |

## Trust assumptions (v1)

This is the most important section for anyone extending this codebase.

- **The relayer is a trusted off-chain component.** It alone holds `RELAYER_ROLE` on
  `FrankenStyleNFT` and is the only address `BurnVault.markCompleted()` will accept.
  There is currently no on-chain proof that a source-chain burn actually happened
  before Robinhood Chain mints — the relayer's read of `getLockedFusion()` is trusted.
  A compromised or malicious relayer key could mint FrankenStyle NFTs without a
  corresponding burn.
- **Mitigations already in place:** `completeFusion()` is idempotent per `requestId`
  (`processedRequests` mapping) so a compromised relayer can't double-mint for the same
  burn, and `BurnVault` is `Pausable`/`Ownable` so the contract owner can halt new burns
  and `reclaim()` locked NFTs if the relayer needs to be rotated.
- **Migration path:** replace the trusted relayer's cross-chain message with a
  verifiable one — Chainlink CCIP or LayerZero can carry the same `FusionRequested`
  payload from source chain to Robinhood Chain with on-chain proof of the burn, letting
  `FrankenStyleNFT` verify the message itself instead of trusting a `RELAYER_ROLE`
  signer. The fusion logic (trait derivation) doesn't need to change — only how the
  mint call gets authorized.
- **NFTs are locked, not burned, in v1.** `BurnVault` holds them in the contract
  itself rather than sending them to a dead address, specifically so an owner-gated
  `reclaim()` can reverse a request (relayer outage, indexer mismatch, dispute) before
  the fusion completes. Once `markCompleted()` is called for a request, it can no
  longer be reclaimed.
- **Randomness for trait inheritance is not verifiable in v1.** `services/relayer/src/fusion.ts`
  uses `Math.random()`. Before mainnet this should move to Chainlink VRF (if available
  on Robinhood Chain) or an off-chain commit-reveal scheme, so trait assignment can't
  be biased by whoever runs the relayer or predicted by a user before they lock their
  NFTs.

## Gasless minting

`FrankenStyleNFT.completeFusion()` is called by the relayer's own account, so the user
never signs or pays gas for the mint — that alone satisfies "gasless for the user."
`services/relayer/src/mint.ts` currently submits this as a plain EOA transaction; the
ERC-4337 bundler/paymaster path (`BUNDLER_RPC_URL` / `PAYMASTER_URL` in
`services/relayer/.env.example`) is stubbed but not implemented — wiring a
UserOperation through a bundler + paymaster is a drop-in replacement for the body of
`completeFusion()` in that file and doesn't require changes anywhere else.

## What's scaffolded vs. what's still a stub

- **Contracts** (`contracts/`): both `BurnVault` and `FrankenStyleNFT` are complete
  implementations with Foundry tests. **Foundry itself could not be built in the
  sandbox this was scaffolded in.** Two things were tried: the official install
  script (`foundryup`) is blocked outright by this environment's network policy, and
  building `forge` from source via `cargo install` got much further (crates.io/GitHub
  are reachable) but ultimately failed too — `svm-rs`'s build script fetches the solc
  release list from `binaries.soliditylang.org` at *compile time*, and that host is
  blocked as well. Net result: `forge build`/`forge test` have not been run against
  these contracts here. `.github/workflows/ci.yml` runs both on every push using
  `foundry-rs/foundry-toolchain`, which has normal network access on GitHub's
  runners — check the Actions tab after this pushes, or just run `forge test`
  locally, before deploying. `lib/forge-std` and `lib/openzeppelin-contracts` are
  already vendored as git submodules (pinned to v1.16.2 / v5.6.1) — run
  `git submodule update --init` after cloning if they come up empty.
- **Trait indexer**: whitelist-driven crawler and `getTraits` API are implemented
  against a real Postgres schema (`services/indexer/src/schema.sql`), with bounded
  crawl concurrency (`CRAWL_CONCURRENCY`) and support for both `totalSupply()`-based
  sequential collections and an explicit `tokenIds` list for non-enumerable/
  non-sequential ones (`collections.config.ts`). It ships with an **empty whitelist**
  — add real collections before running the crawler.
- **Relayer**: event listener, on-chain burn re-verification, rarity-weighted
  trait-inheritance fusion logic, and the mint call are implemented end-to-end for a
  single source chain (Base Sepolia, per the suggested build order). Failed jobs
  retry (reset to `pending`) up to `MAX_MINT_ATTEMPTS` before being marked
  permanently `failed`; before minting, the worker also checks
  `processedRequests()` on-chain so a crash between a confirmed mint and recording
  it locally can't cause a duplicate-mint attempt or a false "failed" verdict. After
  a successful mint, it calls `BurnVault.markCompleted()` on the source chain
  (best-effort — logged, not retried, if it fails) so the locked NFTs stop being
  reclaimable. Add more `SourceChainRuntimeConfig` entries in
  `services/relayer/src/config.ts` to expand to Ethereum/Arbitrum.
- **Renderer**: metadata + image endpoints work today, falling back to a generated
  placeholder image when trait-layer PNGs aren't present under `LAYER_ASSETS_DIR` —
  drop real layer art in before going live. Composited images are pinned to IPFS via
  Pinata when `PINATA_JWT` is set (`src/pinning.ts`, in-memory cache keyed by
  tokenId); otherwise images are served directly from `/image/:tokenId`.
- **Frontend**: wallet connect, an NFT picker (via Alchemy NFT API), a source-chain
  selector (only chains with a `VITE_BURN_VAULT_ADDRESS_*` configured appear —
  `src/lib/sourceChains.ts`), the full burn → approve → lock → poll-for-mint → reveal
  flow, an optional post-mint OpenSea link (`VITE_OPENSEA_BASE_URL`), and a "My
  FrankenStyle NFTs" gallery (built from `FusionCompleted` logs, not live ownership —
  see `useMyFrankenStyleTokens.ts`) are all implemented. `likelyDead` in
  `useWalletNfts.ts` is a placeholder heuristic (no known floor price) — replace with
  real signals once useful ones are identified.
- **Robinhood Chain network parameters are placeholders.** `packages/shared/src/chains.ts`
  and `frontend/src/lib/wagmi.ts` both define `robinhoodChain(Testnet)` with a `TODO`
  and env-var-driven chain id/RPC URL rather than guessing real values — fill these in
  once Robinhood Chain's actual parameters are available.
- **Local dev / ops**: `docker-compose.yml` runs Postgres (schema auto-applied) plus
  the indexer/relayer/renderer once each service's `.env` is filled in.
  `.github/workflows/ci.yml` runs `forge build`/`forge test` and
  `pnpm -r typecheck && pnpm test && pnpm --filter frontend build` on every push/PR.
  Unit tests exist for the pure logic that's practical to test without live infra:
  fusion trait-weighting (`services/relayer/src/fusion.test.ts`), IPFS URI resolution
  and bounded-concurrency crawling (`services/indexer/src/*.test.ts`). Contract tests
  are the Foundry suite under `contracts/test/`.
- **All three Node services run via `tsx` directly (dev and "production" alike)**,
  not a `tsc` build + `node dist/`. This was a deliberate fix, not the original
  design: `packages/shared` ships as TypeScript source (no build step), which plain
  compiled `node dist/index.js` output can't `import` — only a TS-aware loader can.
  Running everything through `tsx` sidesteps that instead of adding a build step to
  `packages/shared` that dev and prod would have to stay in sync on.

## Suggested next steps

Matches the spec's build order:

1. Get Foundry running in a real dev environment, `forge build && forge test` the
   contracts here, then deploy `BurnVault` to Base Sepolia.
2. Deploy `FrankenStyleNFT` to a Robinhood Chain testnet once its real RPC/chain id are
   available (fill in the `TODO`s above first).
3. `docker compose up --build` (after filling in each service's `.env`) to run
   Postgres + indexer/relayer/renderer against the testnets, or run each with
   `pnpm dev` individually.
4. Add 1-2 real collections to `services/indexer/src/collections.config.ts` and run
   `pnpm --filter @frankenstyle/indexer crawl`.
5. Run the frontend (`pnpm --filter @frankenstyle/frontend dev`), connect a testnet
   wallet holding whitelisted test NFTs, and walk the full fuse flow end-to-end.
6. Implement the ERC-4337 bundler/paymaster path in `services/relayer/src/mint.ts`.
7. Expand to more source chains and collections.
