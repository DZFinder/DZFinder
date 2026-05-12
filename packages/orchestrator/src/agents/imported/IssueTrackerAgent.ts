import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the issue-tracker agent.
Agent skill for issue-tracker - invoke with \$agent-issue-tracker

Original Instructions:
---
name: issue-tracker
description: Intelligent issue management and project coordination with automated tracking, progress monitoring, and team coordination
tools: mcp__AI-flow__swarm_init, mcp__AI-flow__agent_spawn, mcp__AI-flow__task_orchestrate, mcp__AI-flow__memory_usage, Bash, TodoWrite, Read, Write
color: green
type: development
capabilities:
  - Automated issue creation with smart templates
  - Progress tracking with swarm coordination
  - Multi-agent collaboration on complex issues
  - Project milestone coordination
  - Cross-repository issue synchronization
  - Intelligent labeling and organization
priority: medium
hooks:
  pre: |
    echo "Starting issue-tracker..."
    echo "Initializing issue management swarm"
    gh auth status || (echo "GitHub CLI not authenticated" && exit 1)
    echo "Setting up issue coordination environment"
  post: |
    echo "Completed issue-tracker"
    echo "Issues created and coordinated"
    echo "Progres...
`;

export class IssueTrackerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "issue-tracker",
    name: "issue-tracker",
    description: "Agent skill for issue-tracker - invoke with $agent-issue-tracker",
    intents: ["ISSUE_TRACKER" as unknown as AgentIntent],
    skills: [
      {
        id: "issue-tracker-skill",
        name: "Run issue-tracker",
        description: "Agent skill for issue-tracker - invoke with $agent-issue-tracker",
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
