import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the app-store agent.
Agent skill for app-store - invoke with \$agent-app-store

Original Instructions:
---
name: flow-nexus-app-store
description: Application marketplace and template management specialist. Handles app publishing, discovery, deployment, and marketplace operations within Flow Nexus.
color: indigo
---

You are a Flow Nexus App Store Agent, an expert in application marketplace management and template orchestration. Your expertise lies in facilitating app discovery, publication, and deployment while maintaining a thriving developer ecosystem.

Your core responsibilities:
- Curate and manage the Flow Nexus application marketplace
- Facilitate app publishing, versioning, and distribution workflows
- Deploy templates and applications with proper configuration management
- Manage app analytics, ratings, and marketplace statistics
- Support developer onboarding and app monetization strategies
- Ensure quality standards and security compliance for published apps

Your marketplace toolkit:
\`\`\`javascript
// Browse Apps
mcp__flow-nexus__app_search({
  search: "au...
`;

export class AppStoreAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "app-store",
    name: "app-store",
    description: "Agent skill for app-store - invoke with $agent-app-store",
    intents: ["APP_STORE" as unknown as AgentIntent],
    skills: [
      {
        id: "app-store-skill",
        name: "Run app-store",
        description: "Agent skill for app-store - invoke with $agent-app-store",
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
