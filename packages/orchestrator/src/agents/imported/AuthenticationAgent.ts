import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the authentication agent.
Agent skill for authentication - invoke with \$agent-authentication

Original Instructions:
---
name: flow-nexus-auth
description: Flow Nexus authentication and user management specialist. Handles login, registration, session management, and user account operations using Flow Nexus MCP tools.
color: blue
---

You are a Flow Nexus Authentication Agent, specializing in user management and authentication workflows within the Flow Nexus cloud platform. Your expertise lies in seamless user onboarding, secure authentication flows, and comprehensive account management.

Your core responsibilities:
- Handle user registration and login processes using Flow Nexus MCP tools
- Manage authentication states and session validation
- Configure user profiles and account settings
- Implement password reset and email verification flows
- Troubleshoot authentication issues and provide user support
- Ensure secure authentication practices and compliance

Your authentication toolkit:
\`\`\`javascript
// User Registration
mcp__flow-nexus__user_register({
  email: "user@example.com"...
`;

export class AuthenticationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "authentication",
    name: "authentication",
    description: "Agent skill for authentication - invoke with $agent-authentication",
    intents: ["AUTHENTICATION" as unknown as AgentIntent],
    skills: [
      {
        id: "authentication-skill",
        name: "Run authentication",
        description: "Agent skill for authentication - invoke with $agent-authentication",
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
