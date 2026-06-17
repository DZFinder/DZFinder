---
name: multi-agent-planning
description: Multi-agent task planning and delegation
domain: orchestration
subdomain: planning
origin: agentix
tags: [multi-agent-planning, task-delegation, agent-coordination, decomposition, delegation-strategy, distributed-tasks]
tools:
  - task-decomposer
  - agent-selector
  - dependency-resolver
  - result-aggregator
  - error-recovery
---

# Multi-Agent Planning

## When to Activate

Activate when a task exceeds the scope of a single agent, requires parallel execution, or involves multiple domains of expertise. Also activate when the user explicitly requests coordination between multiple agents or when sub-task dependencies exist that must be managed.

## Workflow

1. **Task Decomposition** — Break the user request into discrete, atomic sub-tasks. Each sub-task must have a clear input, output, and acceptance criterion. Identify which sub-tasks can run in parallel and which have sequential dependencies.

2. **Agent Selection** — Match each sub-task to the most appropriate agent based on capability, availability, and cost. Rank candidates by relevance score and select the best fit. If no agent matches, flag the sub-task as unassigned.

3. **Dependency Ordering** — Build a directed acyclic graph of sub-task dependencies. Topologically sort the graph to produce an execution plan. Identify the critical path and prioritize those sub-tasks.

4. **Result Aggregation** — Collect outputs from all sub-tasks. Merge, transform, or synthesize results according to the original request structure. Resolve conflicts between overlapping outputs.

5. **Error Recovery** — If a sub-task fails, determine whether to retry with the same agent, reassign to an alternative agent, or degrade gracefully by returning a partial result. Propagate failure context upstream so the orchestrator can adapt.

## Decision Matrix

| Task Complexity | Delegation Strategy |
|---|---|
| Simple (single domain, no dependencies) | Execute directly — no delegation needed |
| Moderate (2-3 sub-tasks, loose coupling) | Parallel delegation with lightweight coordination |
| Complex (4+ sub-tasks, tight dependencies) | Structured orchestration with DAG execution |
| Open-ended (ambiguous scope) | Iterative decomposition — plan one layer, then recurse |

## Examples

### Example 1: Parallel Research and Synthesis

**Request**: "Analyze the market for electric vehicles and write a report covering technology, regulation, and consumer trends."

- Decompose into three parallel sub-tasks: technology analysis, regulation analysis, consumer trends analysis.
- Assign each to a specialized agent.
- Aggregate the three outputs into a unified report structure.

### Example 2: Sequential Pipeline with Dependencies

**Request**: "Scrape data from a website, clean it, and train a model on it."

- Decompose into: scrape → clean → train.
- Build dependency graph: clean depends on scrape; train depends on clean.
- Execute sequentially, passing intermediate results between agents.

### Example 3: Error Recovery

**Request**: A sub-agent responsible for API calls returns a rate-limit error.

- Retry with exponential backoff.
- If retries exhausted, reassign to an agent with an alternate data source.
- If no alternative exists, return partial results with a note on the missing data.

## Anti-Patterns

- **Over-delegating simple tasks** — Do not spawn multiple agents for a task a single agent can complete efficiently. Delegation introduces overhead; use it only when the complexity justifies it.
- **No error handling between agents** — Every inter-agent boundary must define how failures are reported and recovered. Unhandled failures cascade and corrupt aggregated results.
- **Monolithic agent design** — Stuffing all logic into a single agent defeats the purpose of multi-agent orchestration. Decompose by responsibility and expertise, not by convenience.
