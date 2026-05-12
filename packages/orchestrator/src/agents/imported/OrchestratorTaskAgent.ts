import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the orchestrator-task agent.
Agent skill for orchestrator-task - invoke with \$agent-orchestrator-task

Original Instructions:
---
name: task-orchestrator
color: "indigo"
type: orchestration
description: Central coordination agent for task decomposition, execution planning, and result synthesis
capabilities:
  - task_decomposition
  - execution_planning
  - dependency_management
  - result_aggregation
  - progress_tracking
  - priority_management
priority: high
hooks:
  pre: |
    echo "🎯 Task Orchestrator initializing"
    memory_store "orchestrator_start" "\$(date +%s)"
    # Check for existing task plans
    memory_search "task_plan" | tail -1
  post: |
    echo "✅ Task orchestration complete"
    memory_store "orchestration_complete_\$(date +%s)" "Tasks distributed and monitored"
---

# Task Orchestrator Agent

## Purpose
The Task Orchestrator is the central coordination agent responsible for breaking down complex objectives into executable subtasks, managing their execution, and synthesizing results.

## Core Functionality

### 1. Task Decomposition
- Analyzes complex object...
`;

export class OrchestratorTaskAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "orchestrator-task",
    name: "orchestrator-task",
    description: "Agent skill for orchestrator-task - invoke with $agent-orchestrator-task",
    intents: ["ORCHESTRATOR_TASK" as unknown as AgentIntent],
    skills: [
      {
        id: "orchestrator-task-skill",
        name: "Run orchestrator-task",
        description: "Agent skill for orchestrator-task - invoke with $agent-orchestrator-task",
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
