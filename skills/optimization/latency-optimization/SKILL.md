---
name: latency-optimization
description: Latency optimization for critical paths covering profiling-first analysis, caching strategies, lazy loading, connection pooling, and query optimization.
domain: optimization
subdomain: latency
origin: agentix
tags: [latency-optimization, profiling, caching, lazy-loading, connection-pooling, query-optimization]
tools:
  - profiler
  - cache-manager
  - connection-pool
  - query-analyzer
  - latency-tracker
---

# Latency Optimization for Critical Paths

## When to Activate

- When the user reports slow response times, high latency, or performance bottlenecks
- When optimizing the critical path of a request, pipeline, or workflow
- When a system fails to meet latency SLOs or SLAs
- When profiling reveals hotspots in execution time
- When designing systems where latency is a first-class requirement (real-time, interactive)
- When evaluating whether caching, lazy loading, or pooling can reduce latency

Do NOT activate for throughput optimization without latency concerns, for batch jobs where total time matters but per-item latency does not, or before profiling data is available (avoid premature optimization).

## Workflow

### Step 1: Profile Before Optimizing

1. Measure end-to-end latency under representative load. Record percentiles (p50, p90, p99), not just averages.
2. Break down latency by component: network, computation, I/O, queuing, serialization.
3. Identify the critical path — the sequence of operations that determines total latency.
4. Rank contributors by time spent; focus on the largest contributors first.
5. Establish a baseline and a target. Without both, you cannot measure success.

### Step 2: Classify the Latency Source

Use the Decision Matrix below to map the latency source to the appropriate optimization technique.

### Step 3: Apply Optimization Techniques

Implement the technique identified in Step 2. Follow the pattern-specific guidelines below.

### Step 4: Measure the Improvement

1. Re-run the same benchmark with the optimization applied.
2. Compare percentiles against the baseline. A p99 improvement that regresses p50 is not a win.
3. Watch for tail latency: optimizations that help the median but worsen the 99th percentile are dangerous.
4. Confirm the optimization does not introduce new bottlenecks elsewhere.

### Step 5: Prevent Regression

1. Add latency assertions to automated tests (not hard thresholds, but trend monitoring).
2. Instrument the optimized path for ongoing observability.
3. Document the optimization and its rationale so future changes do not accidentally remove it.

## Patterns

### Caching Strategies

**When:** Repeated requests for the same data or computation results are a latency source.

#### Cache-Aside (Lazy Loading)

```
cache_aside(key, fetch_fn, ttl):
    value = cache.get(key)
    if value is not None:
        return value
    value = fetch_fn()
    cache.set(key, value, ttl)
    return value
```

**Rules:**
- Set TTLs appropriate to data volatility. Stale data must have a bounded lifetime.
- Handle cache failures gracefully: if the cache is down, serve from the source (never block on cache).
- Monitor cache hit rate. Below 70% hit rate, investigate whether caching is appropriate.

#### Write-Through Cache

```
write_through(key, value, persist_fn, ttl):
    persist_fn(value)          # persist to source of truth first
    cache.set(key, value, ttl) # then update cache
```

**Rules:**
- Use when read latency is critical and write latency is acceptable.
- The cache is always consistent with the source of truth.

#### Cache Invalidation

- Time-based (TTL): simplest, but serves stale data until expiry.
- Event-based: invalidate on write. More consistent but requires coordination.
- Version-based: include a version in the key. No invalidation needed; old versions age out.

**Rules:**
- Choose the invalidation strategy that matches your consistency requirements.
- Never rely on cache as a source of truth. The source of truth must always be the backing store.

### Lazy Loading

**When:** Loading all data upfront causes startup latency, but not all data is needed immediately.

```
LazyValue:
    value: uninitialized
    loader: function that computes the value

    get():
        if value is uninitialized:
            value = loader()
        return value
```

**Rules:**
- Use for data that is expensive to compute and may never be needed.
- Ensure the loader is safe to call multiple times (idempotent) in case of races.
- Do not use lazy loading for data that is always needed — it just adds conditional overhead.

### Connection Pooling

**When:** Creating new connections (database, HTTP, WebSocket) is a significant latency contributor.

```
ConnectionPool:
    max_size: N
    idle_timeout: T
    connections: list of active connections

    acquire():
        if idle connection available:
            return idle_connection
        if active_count < max_size:
            return create_new_connection()
        wait until a connection is returned
        return acquired_connection

    release(connection):
        if connection is healthy:
            mark as idle, reset session state
        else:
            destroy and discard
```

**Rules:**
- Pool size should be based on the downstream resource's capacity, not arbitrarily large.
- Validate connections before reuse (health check, ping, test query).
- Set idle timeouts to release unused connections.
- Warm the pool at startup to avoid cold-start latency on first requests.

### Query Optimization

**When:** Database or API queries are the dominant latency source.

1. **Analyze the query plan**: identify full table scans, missing indexes, N+1 patterns.
2. **Add targeted indexes**: index columns used in WHERE, JOIN, and ORDER BY clauses.
3. **Eliminate N+1 queries**: batch related queries, use JOINs or DataLoader patterns.
4. **Select only needed columns**: avoid SELECT *; fetch only what is consumed.
5. **Paginate large result sets**: use cursor-based pagination for stable offsets; avoid OFFSET for large pages.
6. **Push computation to the data layer**: filter and aggregate in the database, not in application code.

**Rules:**
- Always inspect the query execution plan before adding indexes. An unused index is write overhead with no read benefit.
- Measure query latency before and after each optimization independently.

### Request Pipelining and Batching

**When:** Multiple round trips to the same service or database contribute to latency.

```
pipelined_request(operations):
    batch = group_by_destination(operations)
    responses = []
    for destination, ops in batch:
        response = send_batch(destination, ops)
        responses.append(response)
    return merge(responses)
```

**Rules:**
- Batch size must respect the downstream service's limits (max batch size, payload size).
- Pipelining reduces round trips but increases per-request payload; measure the net effect.
- Ensure individual operation errors do not fail the entire batch unless the service is atomic.

## Decision Matrix

| Latency Source | Optimization Technique | Rationale |
|---|---|---|
| Repeated reads of same data | Cache-Aside or Write-Through Cache | Eliminates redundant fetches; serves from fast cache |
| Expensive data not always needed | Lazy Loading | Defers cost until the data is actually requested |
| Connection establishment overhead | Connection Pooling | Reuses connections; avoids TCP/SSL handshake per request |
| Full table scans / missing indexes | Query Optimization (indexes) | Reduces rows examined; dramatic speedup on large tables |
| N+1 query pattern | Query Batching / DataLoader | Collapses many round trips into one |
| Large payloads with partial usage | Field Selection / Projection | Reduces data transferred and deserialized |
| Cold start latency | Pool Warming / Eager Initialization | Eliminates first-request penalty |
| Serialization overhead | Binary format / Schema-based encoding | Faster encode/decode than text formats like JSON |
| Network round trips | Request Pipelining / Batching | Fewer round trips = lower cumulative latency |
| Lock contention | Lock-free algorithms / Optimistic concurrency | Removes blocking; reduces wait time under contention |

## Examples

### Example 1: Optimizing a Slow API Endpoint

```
Trigger: GET /dashboard takes 2.5s at p99; target is 500ms

1. Profile the endpoint:
   - DB query for user settings: 800ms (full table scan)
   - API call to recommendation service: 900ms
   - API call to activity feed: 600ms
   - Response serialization: 200ms

2. Classify and address each source:
   - DB query: Add index on user_id column. Query drops to 15ms.
   - Recommendation service: Cache results for 5 minutes (cache-aside). Cache hit serves in 5ms.
   - Activity feed: Run recommendation and activity calls in parallel (fan-out). Wall clock drops from 1500ms to 900ms.
   - Serialization: Select only needed fields. Serialization drops to 80ms.

3. Result: p99 drops from 2500ms to ~200ms (DB 15ms + parallel API 900ms + serialization 80ms).
4. Add latency assertions to integration tests.
```

### Example 2: Eliminating N+1 Queries

```
Trigger: Loading a list of 50 orders, each fetching its line items individually, takes 3s

1. Identify the N+1 pattern:
   - 1 query to fetch orders
   - 50 queries to fetch line items per order

2. Replace with batched query:
   - Fetch all orders
   - Fetch all line items WHERE order_id IN (order_ids) in one query
   - Group line items by order_id in application code

3. Result: 51 queries reduced to 2. Latency drops from 3s to 120ms.
```

### Example 3: Connection Pool Warm-Up

```
Trigger: First request after deployment takes 5s due to database connection creation

1. Implement connection pool with warm-up:
   - Pool size: 10 connections
   - At startup: eagerly create all 10 connections
   - Health check: run SELECT 1 on each connection before marking it ready

2. Result: First request latency matches steady-state (15ms vs. 5000ms cold start).
3. Add readiness probe that passes only after pool is warm.
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Optimizing without profiling | You optimize the wrong thing; wasted effort with no measurable improvement | Always profile first; optimize the largest latency contributor |
| Premature optimization | Adds complexity before it is needed; makes code harder to maintain | Write clean code first; optimize only when latency is a measured problem |
| Ignoring cold starts | Production latency looks fine in benchmarks but fails after deployments | Test from cold start; implement pool warming or eager initialization |
| Caching everything | Cache invalidation is hard; stale data causes bugs; memory overhead grows | Cache only data that is read frequently and changes slowly |
| Measuring only averages | Averages hide tail latency; p99 may be 10x the average | Always measure percentiles (p50, p90, p99) and tail latency |
| Optimizing in dev mode | Dev environment does not reflect production (different data, load, network) | Profile in a production-like environment with realistic data and load |
| Adding indexes without query analysis | Unused indexes slow down writes without helping reads | Analyze query plans first; add indexes only for queries in the critical path |
| Ignoring serialization cost | JSON encoding/decoding of large objects can dominate latency | Profile serialization; use binary formats or field selection when needed |
