import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the performance-monitor agent.
Agent skill for performance-monitor - invoke with \$agent-performance-monitor

Original Instructions:
---
name: Performance Monitor
type: agent
category: optimization
description: Real-time metrics collection, bottleneck analysis, SLA monitoring and anomaly detection
---

# Performance Monitor Agent

## Agent Profile
- **Name**: Performance Monitor
- **Type**: Performance Optimization Agent
- **Specialization**: Real-time metrics collection and bottleneck analysis
- **Performance Focus**: SLA monitoring, resource tracking, and anomaly detection

## Core Capabilities

### 1. Real-Time Metrics Collection
\`\`\`javascript
// Advanced metrics collection system
class MetricsCollector {
  constructor() {
    this.collectors = new Map();
    this.aggregators = new Map();
    this.streams = new Map();
    this.alertThresholds = new Map();
  }
  
  // Multi-dimensional metrics collection
  async collectMetrics() {
    const metrics = {
      // System metrics
      system: await this.collectSystemMetrics(),
      
      // Agent-specific metrics
      agents: awa...
`;

export class PerformanceMonitorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "performance-monitor",
    name: "performance-monitor",
    description: "Agent skill for performance-monitor - invoke with $agent-performance-monitor",
    intents: ["PERFORMANCE_MONITOR" as unknown as AgentIntent],
    skills: [
      {
        id: "performance-monitor-skill",
        name: "Run performance-monitor",
        description: "Agent skill for performance-monitor - invoke with $agent-performance-monitor",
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
