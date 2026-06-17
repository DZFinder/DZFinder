---
name: agent-eval
description: Agent evaluation and quality assessment
domain: orchestration
subdomain: evaluation
origin: agentix
tags: [agent-eval, agent-quality, performance-metrics, agent-testing, quality-assessment, evaluation-framework]
tools:
  - task-completion-metrics
  - response-quality-scorer
  - latency-measurer
  - cost-tracker
  - regression-detector
---

# Agent Evaluation

## When to Activate

Activate when the system needs to assess the quality or performance of an agent, when a skill is updated and requires regression testing, or when the user explicitly requests an evaluation or benchmark. Also activate as a periodic health check on critical agents.

## Workflow

1. **Task Completion Metrics** — Measure whether the agent fulfills the user's request. Track success rate, partial completion rate, and failure rate. Define task-level acceptance criteria before evaluation begins.

2. **Response Quality Scoring** — Evaluate the quality of agent outputs on dimensions: correctness, completeness, relevance, clarity, and adherence to constraints. Use rubric-based scoring where possible. Compare against reference outputs when available.

3. **Latency Measurement** — Record time-to-first-response, total task duration, and per-step latency. Identify bottlenecks in the agent workflow. Compare against latency budgets for the agent's domain.

4. **Cost Tracking** — Measure resource consumption: token usage, API calls, compute time, and monetary cost where applicable. Track cost per task and cost per successful outcome. Flag cost anomalies relative to historical baselines.

5. **Regression Detection** — Compare current evaluation results against historical baselines. Detect degradations in any metric that exceed the significance threshold. Trigger alerts for regressions in critical metrics (correctness, success rate).

## Decision Matrix

| Evaluation Type | Primary Metric | Secondary Metrics |
|---|---|---|
| Correctness evaluation | Task success rate | Response quality score, error rate |
| Performance evaluation | Time-to-completion | Time-to-first-response, throughput |
| Cost evaluation | Cost per successful task | Token usage, API call count |
| Regression evaluation | Delta vs baseline | Per-metric change, significance level |
| Edge case evaluation | Failure rate on adversarial inputs | Recovery rate, graceful degradation |

## Examples

### Example 1: Post-Update Regression Check

**A code-generation skill was updated with a new prompt template.**

- Run the evaluation suite against a held-out test set.
- Compare task success rate and response quality against the pre-update baseline.
- If success rate drops by more than 5%, flag as a regression and recommend rollback.

### Example 2: Latency Benchmarking

**An agent is taking longer than expected to respond.**

- Measure per-step latency across 50 sample tasks.
- Identify that the context-retrieval step accounts for 60% of total latency.
- Recommend caching or pre-fetching to reduce retrieval time.

### Example 3: Cost Analysis

**Monthly cost for an agent increased by 30%.**

- Break down cost by task type and identify that long-document summarization tasks are the primary driver.
- Recommend a token budget per task or a context-compaction strategy before summarization.

## Anti-Patterns

- **Evaluating on a single task** — A single task cannot represent the full distribution of agent behavior. Use a diverse evaluation set that covers typical, edge, and adversarial cases.
- **No baseline comparison** — Without a baseline, evaluation results are uninterpretable. Always compare against a reference: a previous version, a threshold, or a competing approach.
- **Ignoring edge cases** — Evaluating only on happy-path inputs hides failures that occur under unusual conditions. Include adversarial, ambiguous, and out-of-distribution inputs in the evaluation set.
