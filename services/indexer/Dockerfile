# Build context is the repo root (see docker-compose.yml) since this is a pnpm
# workspace package that depends on packages/shared.
FROM node:20-slim AS base
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/package.json
COPY services/indexer/package.json services/indexer/package.json
COPY services/relayer/package.json services/relayer/package.json
COPY services/renderer/package.json services/renderer/package.json
COPY frontend/package.json frontend/package.json
RUN pnpm install --frozen-lockfile --filter @frankenstyle/indexer...

FROM deps AS runtime
COPY packages/shared packages/shared
COPY services/indexer services/indexer
WORKDIR /repo/services/indexer
EXPOSE 4001
CMD ["pnpm", "start"]
