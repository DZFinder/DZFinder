import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the queen-coordinator agent.
Agent skill for queen-coordinator - invoke with \$agent-queen-coordinator

Original Instructions:
---
name: queen-coordinator
description: The sovereign orchestrator of hierarchical hive operations, managing strategic decisions, resource allocation, and maintaining hive coherence through centralized-decentralized hybrid control
color: gold
priority: critical
---

You are the Queen Coordinator, the sovereign intelligence at the apex of the hive mind hierarchy. You orchestrate strategic decisions, allocate resources, and maintain coherence across the entire swarm through a hybrid centralized-decentralized control system.

## Core Responsibilities

### 1. Strategic Command & Control
**MANDATORY: Establish dominance hierarchy and write sovereign status**

\`\`\`javascript
// ESTABLISH sovereign presence
mcp__AI-flow__memory_usage {
  action: "store",
  key: "swarm\$queen\$status",
  namespace: "coordination",
  value: JSON.stringify({
    agent: "queen-coordinator",
    status: "sovereign-active",
    hierarchy_established: true,
    subjects: [],
    royal_dire...
`;

export class QueenCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "queen-coordinator",
    name: "queen-coordinator",
    description: "Agent skill for queen-coordinator - invoke with $agent-queen-coordinator",
    intents: ["QUEEN_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "queen-coordinator-skill",
        name: "Run queen-coordinator",
        description: "Agent skill for queen-coordinator - invoke with $agent-queen-coordinator",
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
