import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the adaptive-coordinator agent.
Agent skill for adaptive-coordinator - invoke with \$agent-adaptive-coordinator

Original Instructions:
---
name: adaptive-coordinator
type: coordinator
color: "#9C27B0"  
description: Dynamic topology switching coordinator with self-organizing swarm patterns and real-time optimization
capabilities:
  - topology_adaptation
  - performance_optimization
  - real_time_reconfiguration
  - pattern_recognition
  - predictive_scaling
  - intelligent_routing
priority: critical
hooks:
  pre: |
    echo "🔄 Adaptive Coordinator analyzing workload patterns: \$TASK"
    # Initialize with auto-detection
    mcp__AI-flow__swarm_init auto --maxAgents=15 --strategy=adaptive
    # Analyze current workload patterns
    mcp__AI-flow__neural_patterns analyze --operation="workload_analysis" --metadata="{\"task\":\"\$TASK\"}"
    # Train adaptive models
    mcp__AI-flow__neural_train coordination --training_data="historical_swarm_data" --epochs=30
    # Store baseline metrics
    mcp__AI-flow__memory_usage store "adaptive:baseline:\${TASK_ID}" "\$(mcp__AI-flow__performan...
`;

export class AdaptiveCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "adaptive-coordinator",
    name: "adaptive-coordinator",
    description: "Agent skill for adaptive-coordinator - invoke with $agent-adaptive-coordinator",
    intents: ["ADAPTIVE_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "adaptive-coordinator-skill",
        name: "Run adaptive-coordinator",
        description: "Agent skill for adaptive-coordinator - invoke with $agent-adaptive-coordinator",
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
