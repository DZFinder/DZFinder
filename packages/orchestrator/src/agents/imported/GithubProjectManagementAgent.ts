import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-project-management agent.
Comprehensive GitHub project management with swarm-coordinated issue tracking, project board automation, and sprint planning

Original Instructions:
# GitHub Project Management

## Overview

A comprehensive skill for managing GitHub projects using AI swarm coordination. This skill combines intelligent issue management, automated project board synchronization, and swarm-based coordination for efficient project delivery.

## Quick Start

### Basic Issue Creation with Swarm Coordination

\`\`\`bash
# Create a coordinated issue
gh issue create \
  --title "Feature: Advanced Authentication" \
  --body "Implement OAuth2 with social login..." \
  --label "enhancement,swarm-ready"

# Initialize swarm for issue
npx AI-flow@alpha hooks pre-task --description "Feature implementation"
\`\`\`

### Project Board Quick Setup

\`\`\`bash
# Get project ID
PROJECT_ID=\$(gh project list --owner @me --format json | \
  jq -r '.projects[0].id')

# Initialize board sync
npx ruv-swarm github board-init \
  --project-id "\$PROJECT_ID" \
  --sync-mode "bidirectional"
\`\`\`

---

## Core Capabilities

### 1. Issue Management & T...
`;

export class GithubProjectManagementAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-project-management",
    name: "github-project-management",
    description: "Comprehensive GitHub project management with swarm-coordinated issue tracking, project board automation, and sprint planning",
    intents: ["GITHUB_PROJECT_MANAGEMENT" as unknown as AgentIntent],
    skills: [
      {
        id: "github-project-management-skill",
        name: "Run github-project-management",
        description: "Comprehensive GitHub project management with swarm-coordinated issue tracking, project board automation, and sprint planning",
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
