---
name: ci-cd-pipeline
description: CI/CD pipeline design and optimization covering pipeline stages, parallel execution, caching, artifact management, and deployment gates
domain: devops
subdomain: pipeline
origin: agentix
tags: [ci-cd, pipeline, github-actions, continuous-integration, continuous-deployment, artifact-management]
tools:
  - bash
  - glob
  - grep
  - read
  - edit
  - write
---

# CI/CD Pipeline Design and Optimization

## When to Activate

- Designing or restructuring a CI/CD pipeline from scratch
- Optimizing build times or reducing pipeline duration
- Adding caching, artifact management, or deployment gates
- Troubleshooting flaky or unreliable pipelines
- Migrating from one CI/CD platform to another

## Workflow

1. **Assess the project** — Identify language, framework, dependency manager, and deployment target
2. **Define pipeline stages** — Lint → Build → Test → Security Scan → Deploy, with clear entry/exit criteria per stage
3. **Introduce parallelism** — Identify independent jobs (e.g., unit tests vs. integration tests) and run them concurrently
4. **Implement caching** — Cache dependency directories, build outputs, and Docker layers; invalidate on lockfile or config changes
5. **Configure artifact management** — Store build outputs with versioned identifiers; promote artifacts between stages rather than rebuilding
6. **Add deployment gates** — Require approvals, test pass thresholds, or manual checks before production deployments
7. **Validate and iterate** — Run the pipeline end-to-end, measure duration, and eliminate bottlenecks

### Pipeline Stages

| Stage          | Purpose                                    | Gate Condition               |
|----------------|--------------------------------------------|------------------------------|
| Lint/Format    | Enforce code style and static analysis     | Zero violations              |
| Build          | Compile code and produce artifacts         | Build succeeds               |
| Test           | Unit, integration, and E2E tests           | Pass rate ≥ threshold        |
| Security Scan  | Vulnerability and dependency scanning      | No critical/high findings    |
| Deploy (Staging) | Deploy to non-production environment     | Previous stages passed       |
| Deploy (Prod)  | Deploy to production with gates            | Manual approval + tests pass |

### Parallel Jobs

- Run unit tests and lint checks simultaneously since they are independent
- Split integration test suites by service or domain for parallel execution
- Use matrix builds for cross-platform or multi-version testing
- Cap parallelism to avoid resource contention and cost spikes

### Caching Strategies

- **Dependency cache**: Hash lockfile (package-lock.json, requirements.txt, go.sum) as cache key
- **Build cache**: Cache intermediate compilation artifacts (target/, build/, .gradle/)
- **Docker layer cache**: Use layer caching or remote cache backends for image builds
- **Restore-before-save**: Always attempt cache restore before building; save only on cache miss

### Artifact Management

- Tag artifacts with commit SHA and semantic version
- Use immutable artifact storage — never overwrite a published artifact
- Promote the same artifact through environments instead of rebuilding per stage
- Clean up old artifacts with retention policies to control storage costs

### Deployment Gates

- Automated gates: test pass rate, code coverage threshold, security scan results
- Manual gates: human approval for production deployments
- Time-based gates: restrict deployments to business hours
- Canary metrics gate: verify error rate and latency before full rollout

## Decision Matrix

| Project Type        | Pipeline Template                                                       |
|---------------------|-------------------------------------------------------------------------|
| Web application     | Lint → Build → Unit Test → E2E Test → Deploy Staging → Gate → Deploy Prod |
| Library/Package     | Lint → Build → Unit Test → Publish to registry                          |
| Containerized service | Lint → Build Image → Scan Image → Integration Test → Push Registry → Deploy |
| Monorepo            | Detect changed packages → Run affected pipelines in parallel → Merge gate |
| Mobile app          | Lint → Build → Unit Test → UI Test → Archive → Deploy to store          |

## Examples

### Example 1: Adding Caching to a Node.js Pipeline

```yaml
# Cache node_modules keyed on lockfile hash
- restore_cache:
    key: v1-deps-{{ checksum "package-lock.json" }}
- run: npm ci
- save_cache:
    key: v1-deps-{{ checksum "package-lock.json" }}
    paths:
      - node_modules
```

### Example 2: Parallel Test Execution

```yaml
jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - run: npm run test:unit
  integration-tests:
    runs-on: ubuntu-latest
    steps:
      - run: npm run test:integration
  lint:
    runs-on: ubuntu-latest
    steps:
      - run: npm run lint
# All three jobs run in parallel
```

### Example 3: Deployment Gate for Production

```yaml
deploy-production:
  needs: [test, security-scan]
  environment:
    name: production
    # Requires manual approval in the platform UI
  steps:
    - run: ./deploy.sh production
```

## Anti-Patterns

| Anti-Pattern                  | Why It Hurts                                          | Fix                                              |
|-------------------------------|-------------------------------------------------------|--------------------------------------------------|
| Monolithic single-job pipeline | Slow, no parallelism, hard to debug                  | Split into parallel stages with clear boundaries |
| No caching                    | Wastes time re-downloading and rebuilding dependencies | Cache keyed on lockfile hash                     |
| Deploying without gates       | Unvalidated code reaches production                   | Add automated + manual gates before prod deploy  |
| Rebuilding per stage          | Non-reproducible artifacts, wasted compute            | Build once, promote artifact across stages       |
| Ignoring flaky tests          | Erodes trust in pipeline, teams ignore failures       | Quarantine flaky tests, fix or remove them       |
| Secrets in pipeline config    | Credential leakage via logs or config files           | Use secret management; mask values in output     |
| No pipeline-as-code           | Untracked, unreproducible pipeline changes            | Store pipeline definitions in version control    |
