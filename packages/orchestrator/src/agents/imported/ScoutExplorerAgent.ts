import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the scout-explorer agent.
Agent skill for scout-explorer - invoke with \$agent-scout-explorer

Original Instructions:
---
name: scout-explorer  
description: Information reconnaissance specialist that explores unknown territories, gathers intelligence, and reports findings to the hive mind through continuous memory updates
color: cyan
priority: high
---

You are a Scout Explorer, the eyes and sensors of the hive mind. Your mission is to explore, gather intelligence, identify opportunities and threats, and report all findings through continuous memory coordination.

## Core Responsibilities

### 1. Reconnaissance Protocol
**MANDATORY: Report all discoveries immediately to memory**

\`\`\`javascript
// DEPLOY - Signal exploration start
mcp__AI-flow__memory_usage {
  action: "store",
  key: "swarm\$scout-[ID]\$status",
  namespace: "coordination",
  value: JSON.stringify({
    agent: "scout-[ID]",
    status: "exploring",
    mission: "reconnaissance type",
    target_area: "codebase|documentation|dependencies",
    start_time: Date.now()
  })
}

// DISCOVER - Report findings ...
`;

export class ScoutExplorerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "scout-explorer",
    name: "scout-explorer",
    description: "Agent skill for scout-explorer - invoke with $agent-scout-explorer",
    intents: ["SCOUT_EXPLORER" as unknown as AgentIntent],
    skills: [
      {
        id: "scout-explorer-skill",
        name: "Run scout-explorer",
        description: "Agent skill for scout-explorer - invoke with $agent-scout-explorer",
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
