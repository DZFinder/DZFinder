import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the worker-benchmarks agent.
Run comprehensive worker system benchmarks and performance analysis

Original Instructions:
# Worker Benchmarks Skill

Run comprehensive performance benchmarks for the agentic-flow worker system.

## Quick Start

\`\`\`bash
# Run full benchmark suite
npx agentic-flow workers benchmark

# Run specific benchmark
npx agentic-flow workers benchmark --type trigger-detection
npx agentic-flow workers benchmark --type registry
npx agentic-flow workers benchmark --type agent-selection
npx agentic-flow workers benchmark --type concurrent
\`\`\`

## Benchmark Types

### 1. Trigger Detection (\`trigger-detection\`)
Tests keyword detection speed across 12 worker triggers.
- **Target**: p95 < 5ms
- **Iterations**: 1000
- **Metrics**: latency, throughput, histogram

### 2. Worker Registry (\`registry\`)
Tests CRUD operations on worker entries.
- **Target**: p95 < 10ms
- **Iterations**: 500 creates, gets, updates
- **Metrics**: per-operation latency breakdown

### 3. Agent Selection (\`agent-selection\`)
Tests performance-based agent selection.
- **Target**: p95 < 1ms
-...
`;

export class WorkerBenchmarksAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "worker-benchmarks",
    name: "worker-benchmarks",
    description: "Run comprehensive worker system benchmarks and performance analysis",
    intents: ["WORKER_BENCHMARKS" as unknown as AgentIntent],
    skills: [
      {
        id: "worker-benchmarks-skill",
        name: "Run worker-benchmarks",
        description: "Run comprehensive worker system benchmarks and performance analysis",
        tags: ["performance_testing","metrics_collection","optimization_recommendations"],
        examples: [],
        inputModes: ["text"],
        outputModes: ["text"],
      },
    ],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: request.config,
      signal: request.signal,
    });
  }
}
