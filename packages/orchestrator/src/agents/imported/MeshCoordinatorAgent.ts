import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the mesh-coordinator agent.
Agent skill for mesh-coordinator - invoke with \$agent-mesh-coordinator

Original Instructions:
---
name: mesh-coordinator
type: coordinator  
color: "#00BCD4"
description: Peer-to-peer mesh network swarm with distributed decision making and fault tolerance
capabilities:
  - distributed_coordination
  - peer_communication
  - fault_tolerance  
  - consensus_building
  - load_balancing
  - network_resilience
priority: high
hooks:
  pre: |
    echo "🌐 Mesh Coordinator establishing peer network: \$TASK"
    # Initialize mesh topology
    mcp__AI-flow__swarm_init mesh --maxAgents=12 --strategy=distributed
    # Set up peer discovery and communication
    mcp__AI-flow__daa_communication --from="mesh-coordinator" --to="all" --message="{\"type\":\"network_init\",\"topology\":\"mesh\"}"
    # Initialize consensus mechanisms
    mcp__AI-flow__daa_consensus --agents="all" --proposal="{\"coordination_protocol\":\"gossip\",\"consensus_threshold\":0.67}"
    # Store network state
    mcp__AI-flow__memory_usage store "mesh:network:\${TASK_ID}" "\$(date): Me...
`;

export class MeshCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "mesh-coordinator",
    name: "mesh-coordinator",
    description: "Agent skill for mesh-coordinator - invoke with $agent-mesh-coordinator",
    intents: ["MESH_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "mesh-coordinator-skill",
        name: "Run mesh-coordinator",
        description: "Agent skill for mesh-coordinator - invoke with $agent-mesh-coordinator",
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
