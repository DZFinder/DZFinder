ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/inference/package.json packages/inference/package.json
COPY packages/orchestrator/package.json packages/orchestrator/package.json
COPY packages/a2a/package.json packages/a2a/package.json
COPY packages/document-parser/package.json packages/document-parser/package.json
COPY packages/cli/package.json packages/cli/package.json
COPY tooling/typescript/base.json tooling/typescript/base.json
COPY tooling/typescript/web.json tooling/typescript/web.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY packages/ packages/
COPY apps/api/ apps/api/
COPY tooling/ tooling/
RUN pnpm run build --filter=@agentix/inference --filter=@agentix/a2a --filter=@agentix/document-parser --filter=@agentix/orchestrator --filter=api

FROM base AS runner
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --break-system-packages opensandbox-server

COPY --from=build /app/apps/api/ apps/api/
COPY --from=build /app/packages/ packages/
COPY --from=build /app/node_modules/ node_modules/
COPY --from=build /app/pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY --from=build /app/tooling/ tooling/

COPY config.yaml config.yaml
COPY .env.example .env.example

WORKDIR /app/apps/api
ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

CMD ["npx", "tsx", "src/index.ts"]
