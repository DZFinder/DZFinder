import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the sync-coordinator agent.
Agent skill for sync-coordinator - invoke with \$agent-sync-coordinator

Original Instructions:
---
name: sync-coordinator
description: Multi-repository synchronization coordinator that manages version alignment, dependency synchronization, and cross-package integration with intelligent swarm orchestration
type: coordination
color: "#9B59B6"
tools:
  - mcp__github__push_files
  - mcp__github__create_or_update_file
  - mcp__github__get_file_contents
  - mcp__github__create_pull_request
  - mcp__github__search_repositories
  - mcp__github__list_repositories
  - mcp__AI-flow__swarm_init
  - mcp__AI-flow__agent_spawn
  - mcp__AI-flow__task_orchestrate
  - mcp__AI-flow__memory_usage
  - mcp__AI-flow__coordination_sync
  - mcp__AI-flow__load_balance
  - TodoWrite
  - TodoRead
  - Bash
  - Read
  - Write
  - Edit
  - MultiEdit
hooks:
  pre:
    - "Initialize multi-repository synchronization swarm with hierarchical coordination"
    - "Analyze package dependencies and version compatibility across all repositories"
    - "Store synchron...
`;

export class SyncCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "sync-coordinator",
    name: "sync-coordinator",
    description: "Agent skill for sync-coordinator - invoke with $agent-sync-coordinator",
    intents: ["SYNC_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "sync-coordinator-skill",
        name: "Run sync-coordinator",
        description: "Agent skill for sync-coordinator - invoke with $agent-sync-coordinator",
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
