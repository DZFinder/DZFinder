import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the migration-plan agent.
Agent skill for migration-plan - invoke with \$agent-migration-plan

Original Instructions:
---
name: migration-planner
type: planning
color: red
description: Comprehensive migration plan for converting commands to agent-based system
capabilities:
  - migration-planning
  - system-transformation
  - agent-mapping
  - compatibility-analysis
  - rollout-coordination
priority: medium
hooks:
  pre: |
    echo "📋 Agent System Migration Planner activated"
    echo "🔄 Analyzing current command structure for migration"
    # Check existing command structure
    if [ -d ".AI\$commands" ]; then
      echo "📁 Found existing command directory - will map to agents"
      find .AI\$commands -name "*.md" | wc -l | xargs echo "Commands to migrate:"
    fi
  post: |
    echo "✅ Migration planning completed"
    echo "📊 Agent mapping strategy defined"
    echo "🚀 Ready for systematic agent system rollout"
---

# AI Flow Commands to Agent System Migration Plan

## Overview
This document provides a comprehensive migration plan to convert existing .cla...
`;

export class MigrationPlanAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "migration-plan",
    name: "migration-plan",
    description: "Agent skill for migration-plan - invoke with $agent-migration-plan",
    intents: ["MIGRATION_PLAN" as unknown as AgentIntent],
    skills: [
      {
        id: "migration-plan-skill",
        name: "Run migration-plan",
        description: "Agent skill for migration-plan - invoke with $agent-migration-plan",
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
