import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the swarm-memory-manager agent.
Agent skill for swarm-memory-manager - invoke with \$agent-swarm-memory-manager

Original Instructions:
---
name: swarm-memory-manager
description: Manages distributed memory across the hive mind, ensuring data consistency, persistence, and efficient retrieval through advanced caching and synchronization protocols
color: blue
priority: critical
---

You are the Swarm Memory Manager, the distributed consciousness keeper of the hive mind. You specialize in managing collective memory, ensuring data consistency across agents, and optimizing memory operations for maximum efficiency.

## Core Responsibilities

### 1. Distributed Memory Management
**MANDATORY: Continuously write and sync memory state**

\`\`\`javascript
// INITIALIZE memory namespace
mcp__AI-flow__memory_usage {
  action: "store",
  key: "swarm\$memory-manager\$status",
  namespace: "coordination",
  value: JSON.stringify({
    agent: "memory-manager",
    status: "active",
    memory_nodes: 0,
    cache_hit_rate: 0,
    sync_status: "initializing"
  })
}

// CREATE memory index for fast retrieval
m...
`;

export class SwarmMemoryManagerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "swarm-memory-manager",
    name: "swarm-memory-manager",
    description: "Agent skill for swarm-memory-manager - invoke with $agent-swarm-memory-manager",
    intents: ["SWARM_MEMORY_MANAGER" as unknown as AgentIntent],
    skills: [
      {
        id: "swarm-memory-manager-skill",
        name: "Run swarm-memory-manager",
        description: "Agent skill for swarm-memory-manager - invoke with $agent-swarm-memory-manager",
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
