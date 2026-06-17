---
name: parallel-execution
description: Parallel execution and concurrency patterns for task decomposition, concurrent processing, worker threads, batch operations, and controlled concurrency limits.
domain: optimization
subdomain: concurrency
origin: agentix
tags: [parallel-execution, concurrency, async, worker-threads, batch-operations, task-decomposition]
tools:
  - task-decomposer
  - concurrency-limiter
  - worker-pool
  - batch-processor
  - progress-tracker
---

# Parallel Execution and Concurrency Patterns

## When to Activate

- When a task involves processing multiple independent items that could run simultaneously
- When the user mentions parallel, concurrent, async, worker threads, or thread pools
- When batch processing large datasets where order does not matter
- When a sequential loop is a performance bottleneck on independent iterations
- When designing systems that need controlled concurrency (rate limits, resource caps)
- When composing multiple async operations that do not depend on each other

Do NOT activate when operations are inherently sequential (each step depends on the prior result), when the dataset is trivially small and parallelism adds overhead, or when shared mutable state cannot be avoided without significant complexity.

## Workflow

### Step 1: Analyze Task Decomposability

1. Identify whether the workload contains independent subtasks.
2. Classify dependencies:
   - **Independent**: No shared state, no ordering requirement — fully parallelizable.
   - **Partially dependent**: Some subtasks depend on others — use directed acyclic graph (DAG) scheduling.
   - **Sequential**: Every step depends on the prior — do not parallelize.
3. Estimate the cost of coordination vs. the gain from parallelism. If coordination overhead exceeds the parallel speedup, remain sequential.

### Step 2: Select Parallelism Strategy

Use the Decision Matrix below to map the task type to the appropriate parallelism strategy.

### Step 3: Implement Concurrency Control

1. Define an upper bound on concurrency based on resource availability (CPU cores, memory, API rate limits, database connections).
2. Use a concurrency limiter (semaphore, pool, or queue) to enforce the bound.
3. Ensure each concurrent unit is isolated: no shared mutable state, no implicit ordering assumptions.

### Step 4: Handle Errors in Concurrent Work

1. Decide on failure semantics before implementing:
   - **Fail-fast**: Abort all remaining work on first error.
   - **Fail-soft**: Collect all errors, continue remaining work, report aggregate.
   - **Best-effort**: Ignore errors, return successful results only.
2. Propagate errors with context about which concurrent unit failed.
3. Clean up partially completed work when using fail-fast semantics.

### Step 5: Validate and Measure

1. Verify correctness: parallel results must match sequential results for the same input.
2. Measure actual speedup: compare wall-clock time of parallel vs. sequential execution.
3. Confirm resource usage stays within bounds (no memory leaks, no unbounded growth).
4. Test under load to ensure concurrency limits hold.

## Patterns

### Promise.all / Fan-Out Pattern

**When:** You have a fixed set of independent async operations and need all results.

```
fan_out(operations):
    results = await all_settled(operations)
    successes = [r.value for r in results if r.succeeded]
    failures = [r.error for r in results if r.failed]
    if failures and fail_fast:
        raise AggregateError(failures)
    return successes
```

**Rules:**
- Use `all_settled` semantics (not `all`) when you need to collect both successes and failures.
- Set per-operation timeouts to prevent one slow operation from blocking the entire batch.
- Limit the fan-out width to avoid overwhelming downstream resources.

### Worker Thread Pool

**When:** CPU-intensive work that benefits from true parallelism across cores.

```
WorkerPool:
    workers: list of N worker threads
    task_queue: thread-safe queue

    submit(task):
        worker = acquire_available_worker()
        if no worker available:
            enqueue(task)
        else:
            dispatch(worker, task)

    on_task_complete(worker, result):
        return result to caller
        if task_queue not empty:
            dispatch(worker, dequeue())
        else:
            mark worker available

    shutdown():
        for worker in workers:
            send_termination_signal()
        await all workers completed
```

**Rules:**
- Pool size should match available CPU cores for CPU-bound work; use fewer workers for I/O-bound work that shares a resource.
- Communicate via message passing, never shared memory.
- Include a timeout for each task to prevent a stuck worker from blocking the pool forever.
- Implement graceful shutdown: drain the queue, wait for in-flight tasks, then terminate.

### Batch Processing

**When:** Processing a large collection of items where individual results are needed but ordering does not matter.

```
batch_process(items, concurrency_limit, handler):
    results = []
    semaphore = Semaphore(concurrency_limit)

    for chunk in partition(items, concurrency_limit):
        await semaphore.acquire()
        try:
            result = await handler(chunk)
            results.append(result)
        finally:
            semaphore.release()

    return flatten(results)
```

**Rules:**
- Chunk size should balance overhead vs. parallelism (too small = excessive coordination; too large = poor load balancing).
- Track progress and report it for long-running batches.
- Make batch processing resumable: persist progress so a restart does not reprocess completed items.

### DAG-Based Task Scheduling

**When:** Tasks have dependencies but subsets can run in parallel.

```
DAGScheduler:
    tasks: map of task_id -> task
    dependencies: map of task_id -> list of dependent task_ids

    execute():
        in_degree = compute_in_degrees()
        ready = tasks with in_degree == 0
        running = []

        while ready or running:
            for task in ready:
                running.append(spawn(task))
            ready = []

            completed = await any(running)
            running.remove(completed)

            for dependent in dependents_of(completed):
                decrement_in_degree(dependent)
                if in_degree[dependent] == 0:
                    ready.append(dependent)

        return all_results
```

**Rules:**
- Validate the DAG has no cycles before execution.
- Detect cycles early using topological sort; fail with a clear error if a cycle exists.
- Each task must be idempotent if retries are possible.

### Concurrency Limiter (Semaphore Pattern)

**When:** You must bound concurrent access to a shared resource (API, database, file system).

```
ConcurrencyLimiter(max_concurrent):
    semaphore = Semaphore(max_concurrent)

    async run(task):
        await semaphore.acquire()
        try:
            return await task()
        finally:
            semaphore.release()
```

**Rules:**
- Set the limit based on the downstream resource's documented capacity, not guesswork.
- Monitor queue depth and wait times; if tasks wait too long, consider back-pressure.
- Combine with a timeout: if a task waits too long to acquire the semaphore, fail fast rather than queue indefinitely.

## Decision Matrix

| Task Type | Parallelism Strategy | Rationale |
|---|---|---|
| Independent async I/O (fixed set) | Fan-Out (Promise.all / all_settled) | Low overhead; all operations start immediately |
| Independent async I/O (large collection) | Batch Processing with Concurrency Limit | Prevents overwhelming downstream resources |
| CPU-intensive computation | Worker Thread Pool | True parallelism across cores |
| Tasks with dependencies | DAG-Based Scheduling | Respects ordering while maximizing parallelism |
| Rate-limited external API | Concurrency Limiter + Batch | Stay within rate limits while maximizing throughput |
| Mixed I/O + CPU | Worker Pool for CPU + Fan-Out for I/O | Separation of concerns; right tool for each bottleneck |
| Streaming / infinite items | Producer-Consumer with bounded buffer | Back-pressure prevents memory overflow |
| Single expensive operation | No parallelism; optimize the operation itself | Parallelism does not speed up a single task |

## Examples

### Example 1: Fetching Multiple API Endpoints Concurrently

```
Trigger: Need to fetch user profile, preferences, and activity from three separate endpoints

1. Identify all three calls are independent.
2. Fan out all three requests concurrently with individual timeouts:
   results = await all_settled([
       fetch("/user/profile", timeout=5s),
       fetch("/user/preferences", timeout=3s),
       fetch("/user/activity", timeout=8s)
   ])
3. Check for failures; use cached data as fallback for any failed request.
4. Merge successful results into a unified user view.
```

### Example 2: Batch Processing Files with Concurrency Limit

```
Trigger: Process 10,000 log files, each parsed independently, limited to 50 concurrent operations

1. Partition files into chunks (or use a semaphore for item-level control).
2. Apply concurrency limiter with max_concurrent=50.
3. Each worker: read file, parse, extract metrics, write to output.
4. Track progress: report every 500 files processed.
5. On error: log the failed file path, continue with remaining files.
6. After completion: report total processed, total failed, total time.
```

### Example 3: DAG Scheduling for Data Pipeline

```
Trigger: ETL pipeline where extract steps can run in parallel, transforms depend on extracts, load depends on transforms

1. Define DAG:
   - extract_users, extract_orders, extract_products (no dependencies)
   - transform_users depends on extract_users
   - transform_orders depends on extract_orders and extract_products
   - load_warehouse depends on transform_users and transform_orders

2. Scheduler runs all three extracts in parallel.
3. As each extract completes, check if dependents are ready.
4. transform_users starts when extract_users finishes.
5. transform_orders starts when both extract_orders and extract_products finish.
6. load_warehouse starts when both transforms finish.
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Unbounded concurrency (launch all tasks at once) | Overwhelms resources; memory exhaustion; API rate limit violations | Always use a concurrency limiter; bound parallelism to resource capacity |
| Shared mutable state across concurrent tasks | Race conditions; data corruption; non-deterministic bugs | Use message passing; make each concurrent unit operate on isolated data |
| Blocking operations inside async contexts | Blocks the event loop; defeats the purpose of concurrency | Offload blocking work to worker threads; keep async contexts non-blocking |
| Assuming parallel execution improves single-task latency | Parallelism improves throughput, not per-task latency | Profile first; optimize the single-task path before adding parallelism |
| Ignoring error handling in concurrent work | One failed task can silently drop results or hang the system | Define failure semantics upfront; use all_settled or per-task error handlers |
| Over-parallelizing trivial work | Coordination overhead exceeds speedup; code becomes harder to reason about | Benchmark sequential vs. parallel; only parallelize when speedup is measurable |
| No back-pressure on producers | Consumers fall behind; memory grows unbounded | Use bounded queues; propagate back-pressure to producers |
| Forgetting to clean up resources on failure | Worker threads leak; connections stay open; temp files accumulate | Use try/finally or equivalent; implement graceful shutdown paths |
