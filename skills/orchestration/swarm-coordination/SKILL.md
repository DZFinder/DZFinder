---
name: Swarm Coordination
description: Multi-agent orchestration, task delegation, and coordination patterns
domain: orchestration
subdomain: coordination
tags: [swarm-coordination, multi-agent, task-delegation, distributed, orchestration, agent-collaboration]
version: 1.0.0
---

# Swarm Coordination

Coordinate multiple agents to solve complex tasks through delegation, parallel execution, and result aggregation.

## When to Use
- Tasks requiring multiple specialized agents
- Parallel execution of independent subtasks
- Distributed problem solving
- Complex workflows with multiple steps

## Patterns

### Sequential Handoff
```
Agent A → Agent B → Agent C
```
- Linear task pipeline
- Each agent completes before next starts
- Clear dependencies

### Parallel Execution
```
        → Agent A →
Master              → Aggregator
        → Agent B →
```
- Independent subtasks
- Concurrent execution
- Result merging

### Hierarchical Delegation
```
    Orchestrator
    /    |    \
  A1    A2    A3
 / \         / \
A4 A5       A6 A7
```
- Tree structure
- Recursive delegation
- Bottom-up aggregation

## Implementation
- Define clear agent interfaces
- Use message passing for coordination
- Handle failures gracefully
- Aggregate results consistently
- Monitor progress and timeout
