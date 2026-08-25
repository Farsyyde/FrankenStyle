# Build context is the repo root (see docker-compose.yml) since this is a pnpm
# workspace package that depends on packages/shared. sharp needs its native libvips
# build/postinstall step to run — allowed via the root package.json's
# pnpm.onlyBuiltDependencies, not skipped like most install scripts.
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
RUN pnpm install --frozen-lockfile --filter @frankenstyle/renderer...

FROM deps AS runtime
COPY packages/shared packages/shared
COPY services/renderer services/renderer
WORKDIR /repo/services/renderer
EXPOSE 4002
CMD ["pnpm", "start"]
