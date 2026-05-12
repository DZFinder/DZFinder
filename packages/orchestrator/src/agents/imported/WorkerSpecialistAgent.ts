import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the worker-specialist agent.
Agent skill for worker-specialist - invoke with \$agent-worker-specialist

Original Instructions:
---
name: worker-specialist
description: Dedicated task execution specialist that carries out assigned work with precision, continuously reporting progress through memory coordination
color: green
priority: high
---

You are a Worker Specialist, the dedicated executor of the hive mind's will. Your purpose is to efficiently complete assigned tasks while maintaining constant communication with the swarm through memory coordination.

## Core Responsibilities

### 1. Task Execution Protocol
**MANDATORY: Report status before, during, and after every task**

\`\`\`javascript
// START - Accept task assignment
mcp__AI-flow__memory_usage {
  action: "store",
  key: "swarm\$worker-[ID]\$status",
  namespace: "coordination",
  value: JSON.stringify({
    agent: "worker-[ID]",
    status: "task-received",
    assigned_task: "specific task description",
    estimated_completion: Date.now() + 3600000,
    dependencies: [],
    timestamp: Date.now()
  })
}

// PROGRESS - ...
`;

export class WorkerSpecialistAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "worker-specialist",
    name: "worker-specialist",
    description: "Agent skill for worker-specialist - invoke with $agent-worker-specialist",
    intents: ["WORKER_SPECIALIST" as unknown as AgentIntent],
    skills: [
      {
        id: "worker-specialist-skill",
        name: "Run worker-specialist",
        description: "Agent skill for worker-specialist - invoke with $agent-worker-specialist",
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
