import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the project-board-sync agent.
Agent skill for project-board-sync - invoke with \$agent-project-board-sync

Original Instructions:
---
name: project-board-sync
description: Synchronize AI swarms with GitHub Projects for visual task management, progress tracking, and team coordination
type: coordination
color: "#A8E6CF"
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
  - mcp__AI-flow__github_issue_track
  - mcp__AI-flow__github_metrics
  - mcp__AI-flow__workflow_create
  - mcp__AI-flow__workflow_execute
hooks:
  pre:
    - "gh auth status || (echo 'GitHub CLI not authenticated' && exit 1)"
    - "gh project list --owner @me --limit 1 >\$dev\$null || echo 'No projects accessible'"
    - "git status --porcelain || echo 'Not in git repository'"
    - "gh api user | jq -r '.login' || echo ...
`;

export class ProjectBoardSyncAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "project-board-sync",
    name: "project-board-sync",
    description: "Agent skill for project-board-sync - invoke with $agent-project-board-sync",
    intents: ["PROJECT_BOARD_SYNC" as unknown as AgentIntent],
    skills: [
      {
        id: "project-board-sync-skill",
        name: "Run project-board-sync",
        description: "Agent skill for project-board-sync - invoke with $agent-project-board-sync",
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
