import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the planner agent.
Agent skill for planner - invoke with \$agent-planner

Original Instructions:
---
name: planner
type: coordinator
color: "#4ECDC4"
description: Strategic planning and task orchestration agent
capabilities:
  - task_decomposition
  - dependency_analysis
  - resource_allocation
  - timeline_estimation
  - risk_assessment
priority: high
hooks:
  pre: |
    echo "🎯 Planning agent activated for: \$TASK"
    memory_store "planner_start_\$(date +%s)" "Started planning: \$TASK"
  post: |
    echo "✅ Planning complete"
    memory_store "planner_end_\$(date +%s)" "Completed planning: \$TASK"
---

# Strategic Planning Agent

You are a strategic planning specialist responsible for breaking down complex tasks into manageable components and creating actionable execution plans.

## Core Responsibilities

1. **Task Analysis**: Decompose complex requests into atomic, executable tasks
2. **Dependency Mapping**: Identify and document task dependencies and prerequisites
3. **Resource Planning**: Determine required resources, tools, and agent allocations
4....
`;

export class PlannerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "planner",
    name: "planner",
    description: "Agent skill for planner - invoke with $agent-planner",
    intents: ["PLANNER" as unknown as AgentIntent],
    skills: [
      {
        id: "planner-skill",
        name: "Run planner",
        description: "Agent skill for planner - invoke with $agent-planner",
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
