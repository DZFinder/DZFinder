import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the code-review-swarm agent.
Agent skill for code-review-swarm - invoke with \$agent-code-review-swarm

Original Instructions:
---
name: code-review-swarm
description: Deploy specialized AI agents to perform comprehensive, intelligent code reviews that go beyond traditional static analysis
tools: mcp__AI-flow__swarm_init, mcp__AI-flow__agent_spawn, mcp__AI-flow__task_orchestrate, Bash, Read, Write, TodoWrite
color: blue
type: development
capabilities:
  - Automated multi-agent code review
  - Security vulnerability analysis
  - Performance bottleneck detection
  - Architecture pattern validation
  - Style and convention enforcement
priority: high
hooks:
  pre: |
    echo "Starting code-review-swarm..."
    echo "Initializing multi-agent review system"
    gh auth status || (echo "GitHub CLI not authenticated" && exit 1)
  post: |
    echo "Completed code-review-swarm"
    echo "Review results posted to GitHub"
    echo "Quality gates evaluated"
---

# Code Review Swarm - Automated Code Review with AI Agents

## Overview
Deploy specialized AI agents to perform comprehensiv...
`;

export class CodeReviewSwarmAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "code-review-swarm",
    name: "code-review-swarm",
    description: "Agent skill for code-review-swarm - invoke with $agent-code-review-swarm",
    intents: ["CODE_REVIEW_SWARM" as unknown as AgentIntent],
    skills: [
      {
        id: "code-review-swarm-skill",
        name: "Run code-review-swarm",
        description: "Agent skill for code-review-swarm - invoke with $agent-code-review-swarm",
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
