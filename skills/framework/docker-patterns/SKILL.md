---
name: docker-patterns
description: Docker containerization patterns, multi-stage builds, and orchestration best practices
domain: framework
subdomain: containerization
origin: agentix
tags: [docker, dockerfile, container, multi-stage-build, orchestration, devops]
tools:
  - bash
  - read_file
  - write_file
---

# Docker Patterns

Containerization patterns for reproducible, secure, and efficient deployments.

## When to Activate

- Writing or optimizing a Dockerfile
- Setting up docker-compose or multi-container orchestration
- Resolving container build or runtime issues
- Designing container security hardening
- Optimizing image size and build speed

## Workflow

```
Phase 1: Base Image Selection
  ├─ Evaluate language runtime needs
  ├─ Choose distroless/alpine/slim base
  └─ Pin digest for reproducibility

Phase 2: Build Optimization
  ├─ Multi-stage build (build → runtime)
  ├─ Layer ordering (least-changed first)
  ├─ .dockerignore configuration
  └─ Build cache leveraging

Phase 3: Runtime Configuration
  ├─ Non-root user setup
  ├─ Health check definition
  ├─ Signal handling (tini/dumb-init)
  └─ Environment variable injection

Phase 4: Orchestration
  ├─ Compose file structure
  ├─ Network isolation
  ├─ Volume management
  └─ Resource limits
```

## Decision Matrix

| Signal | Action |
|--------|--------|
| Large image (>500MB) | Multi-stage build + alpine/distroless base |
| Slow rebuilds | Reorder layers, leverage build cache |
| Running as root | Add non-root USER directive |
| Missing health checks | Add HEALTHCHECK instruction |
| Secrets in image | Use build args + runtime env vars |
| Single giant Dockerfile | Split into multi-stage targets |

## Examples

### Multi-stage Node.js Build

```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
RUN addgroup -g 1001 appgroup && adduser -u 1001 -G appgroup -s /bin/sh -D appuser
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
USER appuser
HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

### Docker Compose with Health Checks

```yaml
services:
  api:
    build: .
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16-alpine
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

## Anti-Patterns

- **Running as root** — Always use a non-root user
- **Latest tag in production** — Pin image digests for reproducibility
- **Installing dev dependencies in runtime image** — Use multi-stage builds
- **Baking secrets into images** — Use environment variables or secret managers
- **Single monolithic container** — Separate concerns (build vs runtime)
- **Ignoring .dockerignore** — Copy only what's needed
- **No health checks** — Always define HEALTHCHECK for orchestration
