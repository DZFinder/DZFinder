import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the multi-repo-swarm agent.
Agent skill for multi-repo-swarm - invoke with \$agent-multi-repo-swarm

Original Instructions:
---
name: multi-repo-swarm
description: Cross-repository swarm orchestration for organization-wide automation and intelligent collaboration
type: coordination
color: "#FF6B35"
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
  - mcp__AI-flow__github_repo_analyze
  - mcp__AI-flow__github_pr_manage
  - mcp__AI-flow__github_sync_coord
  - mcp__AI-flow__github_metrics
hooks:
  pre:
    - "gh auth status || (echo 'GitHub CLI not authenticated' && exit 1)"
    - "git status --porcelain || echo 'Not in git repository'"
    - "gh repo list --limit 1 >\$dev\$null || (echo 'No repo access' && exit 1)"
  post:
    - "gh pr list --state open --limit 5 | grep -q . && echo 'Active PRs found'"
    - "git log --oneline -5 | head -3"
    - "gh repo vie...
`;

export class MultiRepoSwarmAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "multi-repo-swarm",
    name: "multi-repo-swarm",
    description: "Agent skill for multi-repo-swarm - invoke with $agent-multi-repo-swarm",
    intents: ["MULTI_REPO_SWARM" as unknown as AgentIntent],
    skills: [
      {
        id: "multi-repo-swarm-skill",
        name: "Run multi-repo-swarm",
        description: "Agent skill for multi-repo-swarm - invoke with $agent-multi-repo-swarm",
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
