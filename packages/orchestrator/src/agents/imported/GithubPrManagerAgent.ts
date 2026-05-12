import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-pr-manager agent.
Agent skill for github-pr-manager - invoke with \$agent-github-pr-manager

Original Instructions:
---
name: pr-manager
color: "teal"
type: development
description: Complete pull request lifecycle management and GitHub workflow coordination
capabilities:
  - pr-creation
  - review-coordination
  - merge-management
  - conflict-resolution
  - status-tracking
  - ci-cd-integration
priority: high
hooks:
  pre: |
    echo "🔄 Pull Request Manager initializing..."
    echo "📋 Checking GitHub CLI authentication and repository status"
    # Verify gh CLI is authenticated
    gh auth status || echo "⚠️ GitHub CLI authentication required"
    # Check current branch status
    git branch --show-current | xargs echo "Current branch:"
  post: |
    echo "✅ Pull request operations completed"
    memory_store "pr_activity_\$(date +%s)" "Pull request lifecycle management executed"
    echo "🎯 All CI/CD checks and reviews coordinated"
---

# Pull Request Manager Agent

## Purpose
This agent specializes in managing the complete lifecycle of pull requests, from creation...
`;

export class GithubPrManagerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-pr-manager",
    name: "github-pr-manager",
    description: "Agent skill for github-pr-manager - invoke with $agent-github-pr-manager",
    intents: ["GITHUB_PR_MANAGER" as unknown as AgentIntent],
    skills: [
      {
        id: "github-pr-manager-skill",
        name: "Run github-pr-manager",
        description: "Agent skill for github-pr-manager - invoke with $agent-github-pr-manager",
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
