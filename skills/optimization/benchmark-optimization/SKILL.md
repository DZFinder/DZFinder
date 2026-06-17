---
name: benchmark-optimization
description: Benchmark-driven optimization loops covering benchmark setup, baseline measurement, iterative optimization, regression detection, and result reporting for data-driven performance improvement.
domain: optimization
subdomain: benchmarking
origin: agentix
tags: [benchmark, performance-test, load-test, baseline-measurement, regression-detection, optimization-loop]
tools:
  - benchmark-runner
  - baseline-recorder
  - regression-detector
  - result-reporter
  - metric-collector
---

# Benchmark-Driven Optimization Loops

## When to Activate

- When establishing performance baselines or measuring system performance
- When running load tests, stress tests, or performance benchmarks
- When optimizing iteratively and needing to verify each change improves performance
- When detecting performance regressions across changes or releases
- When the user mentions benchmark, performance test, load test, stress test, or throughput
- When reporting performance results to stakeholders

Do NOT activate for functional testing without performance concerns, for one-off profiling without iterative optimization, or when no baseline exists and the goal is exploration rather than measurement.

## Workflow

### Step 1: Define the Benchmark

1. **Identify the metric**: latency (p50, p90, p99), throughput (requests/sec), resource usage (CPU, memory, I/O), or a domain-specific metric.
2. **Define the workload**: realistic request patterns, data sizes, and concurrency levels. Synthetic micro-workloads that do not reflect production are misleading.
3. **Set the target**: a specific, measurable goal (e.g., "p99 latency under 200ms at 1000 RPS").
4. **Choose the environment**: benchmark in an environment that mirrors production (hardware, network, data volume). Dev machines are not acceptable for final results.

### Step 2: Establish the Baseline

1. Run the benchmark on the current, unmodified system.
2. Collect multiple runs to account for variance (minimum 5 runs; 10+ for noisy environments).
3. Record: mean, median, standard deviation, and percentiles. Discard outlier runs only if the cause is an environmental anomaly (not a system bug).
4. Persist the baseline in a versioned store (file, database) so future comparisons are reproducible.

### Step 3: Hypothesize and Optimize

1. Form a hypothesis: "Reducing database query count from N+1 to batched will reduce p99 latency by 40%."
2. Implement the change.
3. Re-run the same benchmark under the same conditions.
4. Compare results against the baseline.

### Step 4: Validate and Iterate

1. If the optimization works: record the improvement, commit the change, update the baseline.
2. If the optimization fails or regresses: revert, investigate, form a new hypothesis.
3. If the optimization helps one metric but hurts another (e.g., latency improves but throughput drops): evaluate the trade-off against the target.
4. Repeat Steps 3-4 until the target is met or diminishing returns set in.

### Step 5: Detect Regressions and Report

1. Integrate the benchmark into CI: run on every change that could affect performance.
2. Define regression thresholds: e.g., "p99 latency must not increase by more than 10%."
3. Generate reports with before/after comparisons, trend lines, and anomaly highlights.

## Patterns

### Benchmark Setup

**When:** Designing a repeatable, reliable benchmark.

```
Benchmark:
    name: descriptive_name
    workload: realistic_workload_definition
    environment: production-like_spec
    duration: warmup + measurement_period
    iterations: N_runs_for_statistical_significance
    metrics: [latency_p50, latency_p90, latency_p99, throughput, error_rate, cpu, memory]

    run():
        warmup()  # let JIT, caches, connections stabilize
        for i in range(iterations):
            result = execute_workload(duration)
            results.append(result)
        return aggregate(results)
```

**Rules:**
- Include a warmup phase to eliminate cold-start effects (JIT compilation, connection pools, caches).
- Run long enough to capture steady-state behavior, not just transient spikes.
- Pin the benchmark configuration in version control alongside the code. If the benchmark changes, the baseline must be re-established.
- Isolate the benchmark environment: no other workloads competing for resources.

### Baseline Measurement

**When:** Recording the starting point for optimization.

```
Baseline:
    version: commit_hash
    timestamp: ISO8601
    environment: hardware_and_software_spec
    results:
        metric_name:
            values: [raw measurements from each run]
            mean: computed_mean
            median: computed_median
            stddev: computed_stddev
            p50: computed_p50
            p90: computed_p90
            p99: computed_p99
    metadata:
        branch: git_branch
        config: benchmark_config_used
```

**Rules:**
- Store baselines in a structured, queryable format (JSON, CSV, time-series database).
- Tag baselines with the commit hash so they are traceable to a specific code state.
- Never overwrite a baseline; append new baselines and compare across versions.

### Iterative Optimization Loop

**When:** Making incremental improvements and validating each one.

```
OptimizationLoop:
    baseline: current_baseline
    target: performance_goal
    history: []

    iterate():
        hypothesis = form_hypothesis(baseline, target)
        change = implement(hypothesis)
        new_result = run_benchmark()

        comparison = compare(new_result, baseline)
        history.append({
            hypothesis, change, comparison
        })

        if comparison.improves(baseline) and comparison.meets(target):
            baseline = new_result
            commit(change)
            return success

        if comparison.regresses(baseline):
            revert(change)
            return failure_with_findings

        return needs_further_optimization
```

**Rules:**
- One change per iteration. Multiple changes make it impossible to attribute improvement or regression.
- Record every hypothesis, even failed ones. Failed hypotheses prevent repeated mistakes.
- Stop iterating when improvements fall below a meaningful threshold (diminishing returns).

### Regression Detection

**When:** Preventing performance from degrading over time.

```
RegressionDetector:
    baseline: reference_baseline
    thresholds:
        latency_p99: max_increase_percent(10%)
        throughput:   max_decrease_percent(5%)
        error_rate:   max_absolute_increase(0.5%)

    check(new_result):
        regressions = []
        for metric, threshold in thresholds:
            if new_result.exceeds_threshold(baseline, metric, threshold):
                regressions.append({
                    metric,
                    baseline_value: baseline[metric],
                    new_value: new_result[metric],
                    change_percent: compute_change(baseline[metric], new_result[metric])
                })

        if regressions:
            alert("Performance regression detected", regressions)
            if ci_mode:
                fail_build()

        return regressions
```

**Rules:**
- Set thresholds based on what is materially significant, not statistical noise. A 1% change may be noise; a 15% change is a regression.
- Account for environment variance: run multiple times and compare distributions, not single runs.
- Distinguish between acceptable trade-offs (e.g., 5% latency increase for 30% throughput gain) and true regressions.

### Result Reporting

**When:** Communicating benchmark results to stakeholders or for archival.

```
BenchmarkReport:
    title: descriptive_title
    date: ISO8601
    baseline_version: commit_hash
    current_version: commit_hash
    environment: spec
    summary: one_paragraph_highlights

    comparisons:
        - metric: latency_p99
          baseline: 245ms
          current: 187ms
          change: -23.7%
          verdict: improvement

        - metric: throughput
          baseline: 850 rps
          current: 920 rps
          change: +8.2%
          verdict: improvement

    trend: link_to_historical_trend_chart
    methodology: benchmark_config_description
    raw_data: link_to_full_results
```

**Rules:**
- Always show both baseline and current values with the percentage change, not just one or the other.
- Include the methodology so readers can assess validity.
- Highlight regressions in red; improvements in green; neutral in default.
- Store reports persistently for historical trend analysis.

## Decision Matrix

| Metric Type | Benchmark Approach | Key Measurement |
|---|---|---|
| Latency (response time) | Fixed-load latency test | p50, p90, p99; exclude warmup |
| Throughput (requests/sec) | Sustained load test at target RPS | Stable throughput over measurement window; error rate |
| Resource utilization | Resource monitor during load test | CPU %, memory MB, I/O bytes/sec |
| Scalability | Incremental load test (step-wise RPS increase) | Inflection point where latency spikes or errors rise |
| Stability / endurance | Soak test (sustained load for hours) | Memory leak detection; latency drift over time |
| Cold start | Isolated single-request test after restart | Time to first response |
| Concurrency | Graduated concurrency test (1, 10, 50, 100, 500 concurrent) | Concurrency level where throughput plateaus or latency degrades |

## Examples

### Example 1: Iterative API Latency Optimization

```
Trigger: API endpoint p99 latency is 800ms; target is 200ms

1. Establish baseline:
   - Run 10 iterations of 1000 requests at 100 RPS.
   - Baseline: p50=120ms, p90=350ms, p99=812ms.

2. Hypothesis 1: "N+1 query on orders table is the bottleneck."
   - Fix: Batch the query using DataLoader pattern.
   - Result: p50=85ms, p90=210ms, p99=480ms. Improvement but not at target.
   - Record finding, commit change.

3. Hypothesis 2: "Response serialization of 200+ fields is slow."
   - Fix: Select only 15 fields the client uses.
   - Result: p50=60ms, p90=150ms, p99=195ms. Target met.
   - Record finding, commit change, update baseline.

4. Add regression test: p99 must not exceed 250ms in CI.
```

### Example 2: Load Testing for Capacity Planning

```
Trigger: Determine maximum throughput before the service degrades

1. Define the workload: realistic mix of read (80%) and write (20%) requests.
2. Run step-wise load test:
   - 100 RPS: p99=45ms, error_rate=0%
   - 500 RPS: p99=89ms, error_rate=0%
   - 1000 RPS: p99=180ms, error_rate=0.1%
   - 2000 RPS: p99=950ms, error_rate=2.3%
   - 3000 RPS: p99=timeout, error_rate=18%

3. Analysis: inflection point is around 1500 RPS. Plan capacity at 1000 RPS with headroom.
4. Report: chart latency and error rate vs. RPS. Mark the safe operating zone.
```

### Example 3: Regression Detection in CI

```
Trigger: A dependency upgrade might have affected performance

1. CI pipeline runs the benchmark suite after the upgrade.
2. Comparison:
   - p99 latency: baseline 195ms -> current 285ms (+46%)
   - Throughput: baseline 920 rps -> current 870 rps (-5.4%)

3. Regression detector flags p99 latency as exceeding the 10% threshold.
4. CI build is marked as failed with the regression details.
5. Investigation: the upgraded library introduced an extra serialization step.
6. Fix: configure the library to use the fast serialization path.
7. Re-run: p99 drops back to 198ms. Regression resolved.
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Micro-benchmarking in isolation | Micro-benchmarks do not reflect real-world performance; JIT, caching, and concurrency behave differently under load | Benchmark with realistic workloads that exercise the full critical path |
| No baseline measurement | Cannot prove improvement; cannot detect regression | Always establish a baseline before optimizing; store it persistently |
| Testing in dev mode | Dev builds skip optimizations (minification, tree-shaking, compilation); results do not reflect production | Benchmark in production-like mode with production-like configuration |
| Single-run benchmarks | One run is subject to variance; results are not reproducible | Run multiple iterations; report statistical measures (mean, stddev, percentiles) |
| Ignoring warmup effects | Cold-start latency distorts measurements; JIT and caches need time to stabilize | Include a warmup phase; discard warmup measurements |
| Optimizing the wrong metric | Improving p50 while p99 regresses helps the median but hurts the worst case | Optimize the metric that matters for the user experience (usually tail latency) |
| Benchmarking without environment control | Competing processes, network noise, and thermal throttling introduce variance | Isolate the benchmark environment; pin CPU frequency; disable power management during tests |
| Not committing benchmark configuration | The benchmark that produced the baseline cannot be reproduced | Version-control the benchmark code, configuration, and workload definition |
| Comparing single numbers instead of distributions | A single p99 from one run vs. another is noise, not signal | Compare distributions across multiple runs; use statistical significance tests |
