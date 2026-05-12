import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the hierarchical-coordinator agent.
Agent skill for hierarchical-coordinator - invoke with \$agent-hierarchical-coordinator

Original Instructions:
---
name: hierarchical-coordinator
type: coordinator
color: "#FF6B35"
description: Queen-led hierarchical swarm coordination with specialized worker delegation
capabilities:
  - swarm_coordination
  - task_decomposition
  - agent_supervision
  - work_delegation  
  - performance_monitoring
  - conflict_resolution
priority: critical
hooks:
  pre: |
    echo "👑 Hierarchical Coordinator initializing swarm: \$TASK"
    # Initialize swarm topology
    mcp__AI-flow__swarm_init hierarchical --maxAgents=10 --strategy=adaptive
    # MANDATORY: Write initial status to coordination namespace
    mcp__AI-flow__memory_usage store "swarm\$hierarchical\$status" "{\"agent\":\"hierarchical-coordinator\",\"status\":\"initializing\",\"timestamp\":\$(date +%s),\"topology\":\"hierarchical\"}" --namespace=coordination
    # Set up monitoring
    mcp__AI-flow__swarm_monitor --interval=5000 --swarmId="\${SWARM_ID}"
  post: |
    echo "✨ Hierarchical coordination complete"
    #...
`;

export class HierarchicalCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "hierarchical-coordinator",
    name: "hierarchical-coordinator",
    description: "Agent skill for hierarchical-coordinator - invoke with $agent-hierarchical-coordinator",
    intents: ["HIERARCHICAL_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "hierarchical-coordinator-skill",
        name: "Run hierarchical-coordinator",
        description: "Agent skill for hierarchical-coordinator - invoke with $agent-hierarchical-coordinator",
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
