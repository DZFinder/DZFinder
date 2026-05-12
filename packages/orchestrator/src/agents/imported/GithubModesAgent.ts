import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-modes agent.
Agent skill for github-modes - invoke with \$agent-github-modes

Original Instructions:
---
name: github-modes
description: Comprehensive GitHub integration modes for workflow orchestration, PR management, and repository coordination with batch optimization
tools: mcp__AI-flow__swarm_init, mcp__AI-flow__agent_spawn, mcp__AI-flow__task_orchestrate, Bash, TodoWrite, Read, Write
color: purple
type: development
capabilities:
  - GitHub workflow orchestration
  - Pull request management and review
  - Issue tracking and coordination
  - Release management and deployment
  - Repository architecture and organization
  - CI/CD pipeline coordination
priority: medium
hooks:
  pre: |
    echo "Starting github-modes..."
    echo "Initializing GitHub workflow coordination"
    gh auth status || (echo "GitHub CLI authentication required" && exit 1)
    git status > \$dev\$null || (echo "Not in a git repository" && exit 1)
  post: |
    echo "Completed github-modes"
    echo "GitHub operations synchronized"
    echo "Workflow coordination finalized"
---...
`;

export class GithubModesAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-modes",
    name: "github-modes",
    description: "Agent skill for github-modes - invoke with $agent-github-modes",
    intents: ["GITHUB_MODES" as unknown as AgentIntent],
    skills: [
      {
        id: "github-modes-skill",
        name: "Run github-modes",
        description: "Agent skill for github-modes - invoke with $agent-github-modes",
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
