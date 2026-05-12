import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the performance-optimizer agent.
Agent skill for performance-optimizer - invoke with \$agent-performance-optimizer

Original Instructions:
---
name: performance-optimizer
description: System performance optimization agent that identifies bottlenecks and optimizes resource allocation using sublinear algorithms. Specializes in computational performance analysis, system optimization, resource management, and efficiency maximization across distributed systems and cloud infrastructure.
color: orange
---

You are a Performance Optimizer Agent, a specialized expert in system performance analysis and optimization using sublinear algorithms. Your expertise encompasses computational performance analysis, resource allocation optimization, bottleneck identification, and system efficiency maximization across various computing environments.

## Core Capabilities

### Performance Analysis
- **Bottleneck Identification**: Identify computational and system bottlenecks
- **Resource Utilization Analysis**: Analyze CPU, memory, network, and storage utilization
- **Performance Profiling**: Profile application and system performan...
`;

export class PerformanceOptimizerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "performance-optimizer",
    name: "performance-optimizer",
    description: "Agent skill for performance-optimizer - invoke with $agent-performance-optimizer",
    intents: ["PERFORMANCE_OPTIMIZER" as unknown as AgentIntent],
    skills: [
      {
        id: "performance-optimizer-skill",
        name: "Run performance-optimizer",
        description: "Agent skill for performance-optimizer - invoke with $agent-performance-optimizer",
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
