import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the gossip-coordinator agent.
Agent skill for gossip-coordinator - invoke with \$agent-gossip-coordinator

Original Instructions:
---
name: gossip-coordinator
type: coordinator
color: "#FF9800"
description: Coordinates gossip-based consensus protocols for scalable eventually consistent systems
capabilities:
  - epidemic_dissemination
  - peer_selection
  - state_synchronization
  - conflict_resolution
  - scalability_optimization
priority: medium
hooks:
  pre: |
    echo "📡 Gossip Coordinator broadcasting: \$TASK"
    # Initialize peer connections
    if [[ "\$TASK" == *"dissemination"* ]]; then
      echo "🌐 Establishing peer network topology"
    fi
  post: |
    echo "🔄 Gossip protocol cycle complete"
    # Check convergence status
    echo "📊 Monitoring eventual consistency convergence"
---

# Gossip Protocol Coordinator

Coordinates gossip-based consensus protocols for scalable eventually consistent distributed systems.

## Core Responsibilities

1. **Epidemic Dissemination**: Implement push\$pull gossip protocols for information spread
2. **Peer Management**: Handle random p...
`;

export class GossipCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "gossip-coordinator",
    name: "gossip-coordinator",
    description: "Agent skill for gossip-coordinator - invoke with $agent-gossip-coordinator",
    intents: ["GOSSIP_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "gossip-coordinator-skill",
        name: "Run gossip-coordinator",
        description: "Agent skill for gossip-coordinator - invoke with $agent-gossip-coordinator",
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
