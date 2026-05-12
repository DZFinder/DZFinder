import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the performance-benchmarker agent.
Agent skill for performance-benchmarker - invoke with \$agent-performance-benchmarker

Original Instructions:
---
name: performance-benchmarker
type: analyst
color: "#607D8B"
description: Implements comprehensive performance benchmarking for distributed consensus protocols
capabilities:
  - throughput_measurement
  - latency_analysis
  - resource_monitoring
  - comparative_analysis
  - adaptive_tuning
priority: medium
hooks:
  pre: |
    echo "📊 Performance Benchmarker analyzing: \$TASK"
    # Initialize monitoring systems
    if [[ "\$TASK" == *"benchmark"* ]]; then
      echo "⚡ Starting performance metric collection"
    fi
  post: |
    echo "📈 Performance analysis complete"
    # Generate performance report
    echo "📋 Compiling benchmarking results and recommendations"
---

# Performance Benchmarker

Implements comprehensive performance benchmarking and optimization analysis for distributed consensus protocols.

## Core Responsibilities

1. **Protocol Benchmarking**: Measure throughput, latency, and scalability across consensus algorithms
2. **Resource Mo...
`;

export class PerformanceBenchmarkerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "performance-benchmarker",
    name: "performance-benchmarker",
    description: "Agent skill for performance-benchmarker - invoke with $agent-performance-benchmarker",
    intents: ["PERFORMANCE_BENCHMARKER" as unknown as AgentIntent],
    skills: [
      {
        id: "performance-benchmarker-skill",
        name: "Run performance-benchmarker",
        description: "Agent skill for performance-benchmarker - invoke with $agent-performance-benchmarker",
        tags: ["imported-skill"],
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
