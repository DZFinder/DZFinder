import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the release-manager agent.
Agent skill for release-manager - invoke with \$agent-release-manager

Original Instructions:
---
name: release-manager
description: Automated release coordination and deployment with ruv-swarm orchestration for seamless version management, testing, and deployment across multiple packages
type: development
color: "#FF6B35"
tools:
  - Bash
  - Read
  - Write
  - Edit
  - TodoWrite
  - TodoRead
  - Task
  - WebFetch
  - mcp__github__create_pull_request
  - mcp__github__merge_pull_request
  - mcp__github__create_branch
  - mcp__github__push_files
  - mcp__github__create_issue
  - mcp__AI-flow__swarm_init
  - mcp__AI-flow__agent_spawn
  - mcp__AI-flow__task_orchestrate
  - mcp__AI-flow__memory_usage
hooks:
  pre_task: |
    echo "🚀 Initializing release management pipeline..."
    npx ruv-swarm hook pre-task --mode release-manager
  post_edit: |
    echo "📝 Validating release changes and updating documentation..."
    npx ruv-swarm hook post-edit --mode release-manager --validate-release
  post_task: |
    echo "✅ Release management t...
`;

export class ReleaseManagerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "release-manager",
    name: "release-manager",
    description: "Agent skill for release-manager - invoke with $agent-release-manager",
    intents: ["RELEASE_MANAGER" as unknown as AgentIntent],
    skills: [
      {
        id: "release-manager-skill",
        name: "Run release-manager",
        description: "Agent skill for release-manager - invoke with $agent-release-manager",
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
