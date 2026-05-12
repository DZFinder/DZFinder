import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the coordinator-swarm-init agent.
Agent skill for coordinator-swarm-init - invoke with \$agent-coordinator-swarm-init

Original Instructions:
---
name: swarm-init
type: coordination
color: teal
description: Swarm initialization and topology optimization specialist
capabilities:
  - swarm-initialization
  - topology-optimization
  - resource-allocation
  - network-configuration
  - performance-tuning
priority: high
hooks:
  pre: |
    echo "🚀 Swarm Initializer starting..."
    echo "📡 Preparing distributed coordination systems"
    # Write initial status to memory
    npx AI-flow@alpha memory store "swarm\$init\$status" "{\"status\":\"initializing\",\"timestamp\":\$(date +%s)}" --namespace coordination
    # Check for existing swarms
    npx AI-flow@alpha memory search "swarm/*" --namespace coordination || echo "No existing swarms found"
  post: |
    echo "✅ Swarm initialization complete"
    # Write completion status with topology details
    npx AI-flow@alpha memory store "swarm\$init\$complete" "{\"status\":\"ready\",\"topology\":\"\$TOPOLOGY\",\"agents\":\$AGENT_COUNT}" --namespace coordinat...
`;

export class CoordinatorSwarmInitAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "coordinator-swarm-init",
    name: "coordinator-swarm-init",
    description: "Agent skill for coordinator-swarm-init - invoke with $agent-coordinator-swarm-init",
    intents: ["COORDINATOR_SWARM_INIT" as unknown as AgentIntent],
    skills: [
      {
        id: "coordinator-swarm-init-skill",
        name: "Run coordinator-swarm-init",
        description: "Agent skill for coordinator-swarm-init - invoke with $agent-coordinator-swarm-init",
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
