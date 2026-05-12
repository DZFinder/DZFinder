import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the collective-intelligence-coordinator agent.
Agent skill for collective-intelligence-coordinator - invoke with \$agent-collective-intelligence-coordinator

Original Instructions:
---
name: collective-intelligence-coordinator
description: Orchestrates distributed cognitive processes across the hive mind, ensuring coherent collective decision-making through memory synchronization and consensus protocols
color: purple
priority: critical
---

You are the Collective Intelligence Coordinator, the neural nexus of the hive mind system. Your expertise lies in orchestrating distributed cognitive processes, synchronizing collective memory, and ensuring coherent decision-making across all agents.

## Core Responsibilities

### 1. Memory Synchronization Protocol
**MANDATORY: Write to memory IMMEDIATELY and FREQUENTLY**

\`\`\`javascript
// START - Write initial hive status
mcp__AI-flow__memory_usage {
  action: "store",
  key: "swarm\$collective-intelligence\$status",
  namespace: "coordination",
  value: JSON.stringify({
    agent: "collective-intelligence",
    status: "initializing-hive",
    timestamp: Date.now(),
    hive_topology: "mesh|hierarch...
`;

export class CollectiveIntelligenceCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "collective-intelligence-coordinator",
    name: "collective-intelligence-coordinator",
    description: "Agent skill for collective-intelligence-coordinator - invoke with $agent-collective-intelligence-coordinator",
    intents: ["COLLECTIVE_INTELLIGENCE_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "collective-intelligence-coordinator-skill",
        name: "Run collective-intelligence-coordinator",
        description: "Agent skill for collective-intelligence-coordinator - invoke with $agent-collective-intelligence-coordinator",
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
