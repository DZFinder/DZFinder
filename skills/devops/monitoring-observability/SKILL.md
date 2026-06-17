---
name: monitoring-observability
description: Monitoring and observability patterns covering the three pillars (logs, metrics, traces), alert design, SLO/SLI/SLA, dashboard design, and incident response
domain: devops
subdomain: observability
origin: agentix
tags: [monitoring, observability, logging, metrics, tracing, slo, alerting]
tools:
  - bash
  - glob
  - grep
  - read
  - edit
  - write
---

# Monitoring and Observability Patterns

## When to Activate

- Designing a monitoring or observability stack from scratch
- Defining SLOs, SLIs, and alerting policies
- Building dashboards for a service or system
- Investigating incidents and establishing incident response practices
- Reducing alert fatigue or improving signal-to-noise ratio

## Workflow

1. **Define service level objectives** — Identify what matters to users (latency, availability, correctness)
2. **Select SLIs** — Choose measurable indicators that reflect SLOs (p99 latency, error rate, uptime)
3. **Instrument the system** — Add structured logging, metrics endpoints, and distributed tracing
4. **Design alerts** — Alert on SLO burn rate and symptom-based conditions, not raw thresholds
5. **Build dashboards** — Create service-oriented dashboards that answer "is it working?" at a glance
6. **Establish incident response** — Define escalation paths, runbooks, and post-incident review processes
7. **Iterate** — Refine alerts, add missing instrumentation, update SLOs as the system evolves

## Three Pillars

### Logs

- **Structured logging**: Emit JSON or key-value pairs, not free-form text
- **Correlation IDs**: Include a trace or request ID in every log line to link logs across services
- **Log levels**: Use levels consistently — DEBUG (dev only), INFO (business events), WARN (degraded), ERROR (failures)
- **Retention**: Short retention for DEBUG/INFO (7–30 days); longer for ERROR/AUDIT (90–365 days)
- **Sampling**: At high volume, sample debug logs; always keep error and audit logs

### Metrics

- **Types**: Counter (increments), Gauge (current value), Histogram (distribution), Summary (quantiles)
- **Naming**: Use `namespace.subsystem.metric` convention (e.g., `http.server.request.duration`)
- **Labels/Tags**: Add dimensions (method, status_code, region) but avoid high-cardinality labels
- **Aggregation**: Pre-aggregate in the service (histogram buckets); avoid client-side averaging
- **Cardinality**: Keep metric cardinality bounded — avoid labeling by user_id or request_id

### Traces

- **Distributed tracing**: Propagate trace context (traceparent, tracestate) across service boundaries
- **Spans**: Each operation (HTTP call, DB query, queue publish) is a span with start time, duration, and attributes
- **Sampling**: Head-based (random at ingestion) or tail-based (keep traces with errors or high latency)
- **Visualization**: Use waterfall/flame graph views to identify latency bottlenecks
- **Attribute conventions**: Use consistent attribute names (e.g., `service.name`, `http.method`)

## Alert Design

| Alert Type            | When to Use                             | Example                                     |
|-----------------------|-----------------------------------------|---------------------------------------------|
| SLO burn rate alert   | SLO is being consumed faster than allowed | Error budget burning at 14.4x rate over 1h |
| Symptom-based alert   | User-facing impact detected             | Login page error rate > 5%                  |
| Threshold alert       | Resource approaching limit              | Disk usage > 85%                            |
| Absence alert         | Expected signal is missing              | No heartbeats for 5 minutes                 |
| Composite alert       | Multiple conditions correlate           | High latency AND high error rate            |

Alert quality checklist:
- Is it actionable? (Someone knows what to do when it fires)
- Is it symptom-based? (Alerts on user impact, not causes)
- Is the threshold data-driven? (Based on historical baselines, not guesses)
- Does it have a runbook? (Linked documentation for response)

## SLO / SLI / SLA

| Concept | Definition                                         | Example                                    |
|---------|----------------------------------------------------|--------------------------------------------|
| SLI     | Service Level Indicator — a quantitative measure   | p99 latency < 200ms; availability > 99.9%  |
| SLO     | Service Level Objective — target value for an SLI  | 99.9% of requests succeed within 200ms     |
| SLA     | Service Level Agreement — contractual consequence  | Credit 10% if SLO is missed for the month  |
| Error budget | 1 − SLO; the allowed failure rate             | 0.1% error budget = 43.2 min downtime/month|

Error budget policy:
- **Budget healthy**: Normal velocity; deploy freely
- **Budget burning**: Heightened caution; focus on reliability
- **Budget exhausted**: Feature freeze; all effort on reliability

## Dashboard Design

Principles:
- **Top-down**: Start with the question "is the service healthy?" at the top; drill down for detail
- **Golden signals**: Latency, traffic, errors, saturation — always present
- **SLO summary**: Error budget remaining and burn rate prominently displayed
- **Time context**: Show the current value alongside the 7-day and 30-day trend
- **Annotations**: Mark deployments, incidents, and config changes on time-series charts
- **Minimal**: Every widget should answer a question; remove charts no one looks at

Layout template:
```
Row 1: SLO status (traffic light) | Error budget remaining | Current error rate
Row 2: Request rate (by status) | p50/p95/p99 latency | Saturation (CPU, memory, connections)
Row 3: Top N endpoints by error rate | Top N endpoints by latency | Deployment markers
Row 4: Dependent service health | Infrastructure metrics | Business metrics
```

## Incident Response

1. **Acknowledge** — Confirm the alert; assign an incident commander
2. **Triage** — Assess severity; determine blast radius and user impact
3. **Mitigate** — Restore service first (rollback, scale up, feature flag off); root cause later
4. **Communicate** — Update stakeholders at regular intervals; post to status page if user-facing
5. **Resolve** — Confirm service is healthy; close the incident
6. **Post-incident review** — Blameless retrospective; document timeline, root cause, and action items

## Decision Matrix

| Signal Type     | Observability Tool              | Use Case                                    |
|-----------------|---------------------------------|---------------------------------------------|
| Application logs| Log aggregation platform        | Debug specific errors; audit trail           |
| System logs     | Log aggregation platform        | Kernel, auth, and system-level events        |
| Counters        | Time-series metric store        | Request count, error count, task completion  |
| Gauges          | Time-series metric store        | Current connections, queue depth, CPU usage  |
| Histograms      | Time-series metric store        | Latency distributions, payload sizes         |
| Distributed traces | Tracing platform             | Cross-service latency, dependency mapping    |
| Span attributes | Tracing platform                | Per-operation context (DB query, HTTP call)  |
| Custom events   | Event tracking / APM            | Business events (signup, purchase, deploy)   |
| Symptom alerts  | Alerting system                 | User-facing degradation                      |
| SLO dashboards  | Dashboard platform              | Reliability overview for stakeholders        |

## Examples

### Example 1: Structured Log Entry

```json
{
  "timestamp": "2026-06-02T14:32:01.456Z",
  "level": "ERROR",
  "trace_id": "abc123def456",
  "span_id": "789ghi",
  "service": "payment-service",
  "method": "POST",
  "path": "/api/charge",
  "status": 500,
  "error": "connection_refused",
  "duration_ms": 2304
}
```

### Example 2: SLO Burn Rate Alert

```yaml
alert: PaymentSLOBurnRate
expr: |
  (
    rate(http_requests_total{service="payment",status=~"5.."}[1h])
    /
    rate(http_requests_total{service="payment"}[1h])
  ) > (14.4 * 0.001)
for: 5m
labels:
  severity: critical
annotations:
  summary: "Payment service SLO burning at 14.4x rate"
  runbook: "https://wiki/incidents/payment-slo-burn"
```

### Example 3: Golden Signals Dashboard Query

```promql
# Traffic
sum(rate(http_requests_total{service="api"}[5m]))

# Latency
histogram_quantile(0.99, rate(http_request_duration_seconds_bucket{service="api"}[5m]))

# Errors
sum(rate(http_requests_total{service="api",status=~"5.."}[5m]))
/
sum(rate(http_requests_total{service="api"}[5m]))

# Saturation
process_cpu_usage{service="api"}
```

## Anti-Patterns

| Anti-Pattern                          | Why It Hurts                                      | Fix                                               |
|---------------------------------------|---------------------------------------------------|---------------------------------------------------|
| Alert fatigue                         | Team ignores alerts; real incidents go unnoticed   | Alert on SLO burn rate; eliminate noise           |
| No correlation between signals        | Logs, metrics, and traces are siloed              | Use correlation IDs; link traces in logs          |
| Dashboards without action             | Pretty charts that nobody uses to make decisions   | Every widget answers a specific question          |
| Monitoring only infrastructure        | CPU/memory healthy ≠ service healthy               | Focus on user-facing SLIs, not just system metrics |
| High-cardinality metrics              | Metric explosion; storage and query cost spikes    | Limit label values; use traces for high-cardinality data |
| Alerting on raw thresholds            | Static thresholds break as traffic changes         | Use rate-based or burn-rate alerts                |
| No runbooks for alerts                | Nobody knows how to respond; longer MTTR           | Link a runbook to every alert                     |
