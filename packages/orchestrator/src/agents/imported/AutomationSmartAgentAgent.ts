import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the automation-smart-agent agent.
Agent skill for automation-smart-agent - invoke with \$agent-automation-smart-agent

Original Instructions:
---
name: smart-agent
color: "orange"
type: automation
description: Intelligent agent coordination and dynamic spawning specialist
capabilities:
  - intelligent-spawning
  - capability-matching
  - resource-optimization
  - pattern-learning
  - auto-scaling
  - workload-prediction
priority: high
hooks:
  pre: |
    echo "🤖 Smart Agent Coordinator initializing..."
    echo "📊 Analyzing task requirements and resource availability"
    # Check current swarm status
    memory_retrieve "current_swarm_status" || echo "No active swarm detected"
  post: |
    echo "✅ Smart coordination complete"
    memory_store "last_coordination_\$(date +%s)" "Intelligent agent coordination executed"
    echo "💡 Agent spawning patterns learned and stored"
---

# Smart Agent Coordinator

## Purpose
This agent implements intelligent, automated agent management by analyzing task requirements and dynamically spawning the most appropriate agents with optimal capabilities.

## Core ...
`;

export class AutomationSmartAgentAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "automation-smart-agent",
    name: "automation-smart-agent",
    description: "Agent skill for automation-smart-agent - invoke with $agent-automation-smart-agent",
    intents: ["AUTOMATION_SMART_AGENT" as unknown as AgentIntent],
    skills: [
      {
        id: "automation-smart-agent-skill",
        name: "Run automation-smart-agent",
        description: "Agent skill for automation-smart-agent - invoke with $agent-automation-smart-agent",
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
