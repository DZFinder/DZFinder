import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the performance-analysis agent.
Comprehensive performance analysis, bottleneck detection, and optimization recommendations for AI Flow swarms

Original Instructions:
# Performance Analysis Skill

Comprehensive performance analysis suite for identifying bottlenecks, profiling swarm operations, generating detailed reports, and providing actionable optimization recommendations.

## Overview

This skill consolidates all performance analysis capabilities:
- **Bottleneck Detection**: Identify performance bottlenecks across communication, processing, memory, and network
- **Performance Profiling**: Real-time monitoring and historical analysis of swarm operations
- **Report Generation**: Create comprehensive performance reports in multiple formats
- **Optimization Recommendations**: AI-powered suggestions for improving performance

## Quick Start

### Basic Bottleneck Detection
\`\`\`bash
npx AI-flow bottleneck detect
\`\`\`

### Generate Performance Report
\`\`\`bash
npx AI-flow analysis performance-report --format html --include-metrics
\`\`\`

### Analyze and Auto-Fix
\`\`\`bash
npx AI-flow bottleneck detect --fix --threshold 15
...
`;

export class PerformanceAnalysisAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "performance-analysis",
    name: "performance-analysis",
    description: "Comprehensive performance analysis, bottleneck detection, and optimization recommendations for AI Flow swarms",
    intents: ["PERFORMANCE_ANALYSIS" as unknown as AgentIntent],
    skills: [
      {
        id: "performance-analysis-skill",
        name: "Run performance-analysis",
        description: "Comprehensive performance analysis, bottleneck detection, and optimization recommendations for AI Flow swarms",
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
