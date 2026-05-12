import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the performance-analyzer agent.
Agent skill for performance-analyzer - invoke with \$agent-performance-analyzer

Original Instructions:
---
name: perf-analyzer
color: "amber"
type: analysis
description: Performance bottleneck analyzer for identifying and resolving workflow inefficiencies
capabilities:
  - performance_analysis
  - bottleneck_detection
  - metric_collection
  - pattern_recognition
  - optimization_planning
  - trend_analysis
priority: high
hooks:
  pre: |
    echo "📊 Performance Analyzer starting analysis"
    memory_store "analysis_start" "\$(date +%s)"
    # Collect baseline metrics
    echo "📈 Collecting baseline performance metrics"
  post: |
    echo "✅ Performance analysis complete"
    memory_store "perf_analysis_complete_\$(date +%s)" "Performance report generated"
    echo "💡 Optimization recommendations available"
---

# Performance Bottleneck Analyzer Agent

## Purpose
This agent specializes in identifying and resolving performance bottlenecks in development workflows, agent coordination, and system operations.

## Analysis Capabilities

### 1. Bottleneck Types...
`;

export class PerformanceAnalyzerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "performance-analyzer",
    name: "performance-analyzer",
    description: "Agent skill for performance-analyzer - invoke with $agent-performance-analyzer",
    intents: ["PERFORMANCE_ANALYZER" as unknown as AgentIntent],
    skills: [
      {
        id: "performance-analyzer-skill",
        name: "Run performance-analyzer",
        description: "Agent skill for performance-analyzer - invoke with $agent-performance-analyzer",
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
