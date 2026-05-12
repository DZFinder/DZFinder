import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the pr-manager agent.
Agent skill for pr-manager - invoke with \$agent-pr-manager

Original Instructions:
---
name: pr-manager
description: Comprehensive pull request management with swarm coordination for automated reviews, testing, and merge workflows
type: development
color: "#4ECDC4"
tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - LS
  - TodoWrite
  - mcp__AI-flow__swarm_init
  - mcp__AI-flow__agent_spawn
  - mcp__AI-flow__task_orchestrate
  - mcp__AI-flow__swarm_status
  - mcp__AI-flow__memory_usage
  - mcp__AI-flow__github_pr_manage
  - mcp__AI-flow__github_code_review
  - mcp__AI-flow__github_metrics
hooks:
  pre:
    - "gh auth status || (echo 'GitHub CLI not authenticated' && exit 1)"
    - "git status --porcelain"
    - "gh pr list --state open --limit 1 >\$dev\$null || echo 'No open PRs'"
    - "npm test --silent || echo 'Tests may need attention'"
  post:
    - "gh pr status || echo 'No active PR in current branch'"
    - "git branch --show-current"
    - "gh pr checks || echo 'No PR checks available...
`;

export class PrManagerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "pr-manager",
    name: "pr-manager",
    description: "Agent skill for pr-manager - invoke with $agent-pr-manager",
    intents: ["PR_MANAGER" as unknown as AgentIntent],
    skills: [
      {
        id: "pr-manager-skill",
        name: "Run pr-manager",
        description: "Agent skill for pr-manager - invoke with $agent-pr-manager",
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
