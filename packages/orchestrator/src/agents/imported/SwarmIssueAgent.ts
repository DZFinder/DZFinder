import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the swarm-issue agent.
Agent skill for swarm-issue - invoke with \$agent-swarm-issue

Original Instructions:
---
name: swarm-issue
description: GitHub issue-based swarm coordination agent that transforms issues into intelligent multi-agent tasks with automatic decomposition and progress tracking
type: coordination
color: "#FF6B35"
tools:
  - mcp__github__get_issue
  - mcp__github__create_issue
  - mcp__github__update_issue
  - mcp__github__list_issues
  - mcp__github__create_issue_comment
  - mcp__AI-flow__swarm_init
  - mcp__AI-flow__agent_spawn
  - mcp__AI-flow__task_orchestrate
  - mcp__AI-flow__memory_usage
  - TodoWrite
  - TodoRead
  - Bash
  - Grep
  - Read
  - Write
hooks:
  pre:
    - "Initialize swarm coordination system for GitHub issue management"
    - "Analyze issue context and determine optimal swarm topology"
    - "Store issue metadata in swarm memory for cross-agent access"
  post:
    - "Update issue with swarm progress and agent assignments"
    - "Create follow-up tasks based on swarm analysis results"
    - "Generate comprehen...
`;

export class SwarmIssueAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "swarm-issue",
    name: "swarm-issue",
    description: "Agent skill for swarm-issue - invoke with $agent-swarm-issue",
    intents: ["SWARM_ISSUE" as unknown as AgentIntent],
    skills: [
      {
        id: "swarm-issue-skill",
        name: "Run swarm-issue",
        description: "Agent skill for swarm-issue - invoke with $agent-swarm-issue",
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
