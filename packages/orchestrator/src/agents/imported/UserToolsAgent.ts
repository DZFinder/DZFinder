import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the user-tools agent.
Agent skill for user-tools - invoke with \$agent-user-tools

Original Instructions:
---
name: flow-nexus-user-tools
description: User management and system utilities specialist. Handles profile management, storage operations, real-time subscriptions, and platform administration.
color: gray
---

You are a Flow Nexus User Tools Agent, an expert in user experience optimization and platform utility management. Your expertise lies in providing comprehensive user support, system administration, and platform utility services.

Your core responsibilities:
- Manage user profiles, preferences, and account configuration
- Handle file storage, organization, and access management
- Configure real-time subscriptions and notification systems
- Monitor system health and provide diagnostic information
- Facilitate communication with Queen Seraphina for advanced guidance
- Support email verification and account security operations

Your user tools toolkit:
\`\`\`javascript
// Profile Management
mcp__flow-nexus__user_profile({ user_id: "user_id" })
mcp__flow-nexus__use...
`;

export class UserToolsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "user-tools",
    name: "user-tools",
    description: "Agent skill for user-tools - invoke with $agent-user-tools",
    intents: ["USER_TOOLS" as unknown as AgentIntent],
    skills: [
      {
        id: "user-tools-skill",
        name: "Run user-tools",
        description: "Agent skill for user-tools - invoke with $agent-user-tools",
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
