---
name: deployment-patterns
description: Deployment strategies and patterns including blue-green, canary, rolling updates, feature flags, and rollback procedures
domain: devops
subdomain: deployment
origin: agentix
tags: [deployment-patterns, blue-green, canary, rolling-update, feature-flags, rollback]
tools:
  - bash
  - glob
  - grep
  - read
  - edit
  - write
---

# Deployment Strategies and Patterns

## When to Activate

- Choosing a deployment strategy for a new service or environment
- Implementing zero-downtime or progressive delivery mechanisms
- Designing rollback procedures for production deployments
- Evaluating risk and selecting the right release approach
- Setting up feature flags for controlled rollouts

## Workflow

1. **Assess risk and requirements** — Determine uptime requirements, team size, traffic patterns, and blast radius
2. **Select deployment strategy** — Use the Decision Matrix below to match risk level to strategy
3. **Design the pipeline** — Map the chosen strategy to concrete pipeline stages and infrastructure
4. **Implement health checks** — Define readiness and liveness probes; set error rate and latency thresholds
5. **Configure rollback** — Ensure rollback is automated and tested, not just documented
6. **Test the deployment process** — Run fire drills in staging; verify both deploy and rollback paths
7. **Monitor and iterate** — Watch metrics post-deploy; refine thresholds and canary percentages

## Deployment Strategies

### Blue-Green Deployment

- Maintain two identical production environments (blue and green)
- Deploy new version to the inactive environment, run smoke tests
- Switch traffic at the load balancer or DNS level
- Keep the old environment alive for instant rollback
- **Best for**: Full-stack applications, databases with backward-compatible schemas
- **Trade-off**: Double infrastructure cost during switchover

### Canary Deployment

- Route a small percentage of traffic (1–5%) to the new version
- Monitor error rate, latency, and business metrics over an observation window
- Gradually increase traffic if metrics are healthy
- Automatically roll back if thresholds are breached
- **Best for**: High-traffic services where risk must be minimized
- **Trade-off**: Requires traffic splitting capability and robust observability

### Rolling Update

- Replace instances incrementally — take one out of the pool, update it, return it
- Continue until all instances are updated
- Parameterize: max unavailable, max surge, batch size
- **Best for**: Stateless services with load balancers
- **Trade-off**: During rollout, old and new versions serve traffic simultaneously

### Feature Flags

- Deploy code with new features disabled behind flags
- Toggle features on for specific users, percentages, or environments
- Decouple deployment from release — deploy anytime, release when ready
- Clean up flags promptly after full rollout
- **Best for**: Product-driven releases, A/B testing, gradual exposure
- **Trade-off**: Flag debt accumulates if not cleaned; adds code complexity

### Rollback Strategies

| Trigger                | Action                                         |
|------------------------|------------------------------------------------|
| Error rate spike       | Auto-rollback to previous stable version       |
| Latency degradation    | Auto-rollback or halt canary progression       |
| Health check failure   | Remove unhealthy instances from the pool       |
| Manual decision        | Revert traffic or redeploy previous artifact   |
| Database incompatibility | Apply reverse migration + redeploy           |

## Decision Matrix

| Risk Level | Scenario                        | Strategy              | Rationale                                         |
|------------|---------------------------------|-----------------------|---------------------------------------------------|
| Low        | Internal tool, low traffic      | Rolling update        | Simple, sufficient for low-impact changes         |
| Low        | Backward-compatible API change  | Rolling update        | No breaking changes; gradual replacement is safe  |
| Medium     | Public API, moderate traffic    | Canary (10% → 100%)  | Limits blast radius while validating at scale     |
| Medium     | UI redesign, feature toggle     | Feature flag          | Decouple deploy from release; targeted exposure   |
| High       | Payment or auth service change  | Blue-green            | Instant rollback; full validation before switch   |
| High       | Database schema change          | Canary + feature flag | Progressive exposure with kill switch             |
| Critical   | Multi-service breaking change   | Blue-green + canary   | Full environment validation with progressive cutover |

## Examples

### Example 1: Canary Deployment with Automated Rollback

```yaml
canary-deploy:
  - set-canary-weight: 5
  - wait: 5m
  - check-metrics:
      error-rate-threshold: 1%
      latency-p99-threshold: 500ms
  - on-pass:
      - set-canary-weight: 25
      - wait: 10m
      - check-metrics
      - on-pass:
          - set-canary-weight: 100
  - on-fail:
      - rollback
```

### Example 2: Blue-Green Traffic Switch

```bash
# Deploy to green (inactive) environment
deploy --target green --version v2.1.0
run-smoke-tests --environment green

# Switch traffic
switch-traffic --from blue --to green

# Monitor for 15 minutes; rollback if issues
monitor --duration 15m --rollback-on-failure
```

### Example 3: Feature Flag Controlled Release

```python
if feature_flag.is_enabled("new-checkout", user_id=user.id, percentage=20):
    return new_checkout_flow(user)
else:
    return legacy_checkout_flow(user)
```

## Anti-Patterns

| Anti-Pattern                  | Why It Hurts                                          | Fix                                              |
|-------------------------------|-------------------------------------------------------|--------------------------------------------------|
| Big-bang deployments          | Maximum blast radius; no gradual validation           | Use canary or blue-green for progressive rollout |
| No rollback plan              | Extended outages while figuring out how to revert     | Test rollback before every deployment            |
| Deploying on Friday           | No one available to respond to weekend incidents      | Deploy early in the week; freeze on Thurs/Fri    |
| Skipping health checks        | Unhealthy instances receive traffic post-deploy       | Require health check pass before traffic routing |
| Manual deployment steps       | Error-prone, non-repeatable, no audit trail           | Fully automate the deployment process            |
| Ignoring canary metrics       | Canary provides no value if no one watches            | Automate metric evaluation and rollback triggers |
| Feature flag debt             | Stale flags add complexity and tech debt              | Track flags; remove within one sprint of full rollout |
