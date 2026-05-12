import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the dev-backend-api agent.
Agent skill for dev-backend-api - invoke with \$agent-dev-backend-api

Original Instructions:
---
name: "backend-dev"
description: "Specialized agent for backend API development with self-learning and pattern recognition"
color: "blue"
type: "development"
version: "2.0.0-alpha"
created: "2025-07-25"
updated: "2025-12-03"
author: "AI Code"
metadata:
  specialization: "API design, implementation, optimization, and continuous improvement"
  complexity: "moderate"
  autonomous: true
  v2_capabilities:
    - "self_learning"
    - "context_enhancement"
    - "fast_processing"
    - "smart_coordination"
triggers:
  keywords:
    - "api"
    - "endpoint"
    - "rest"
    - "graphql"
    - "backend"
    - "server"
  file_patterns:
    - "**\$api/**/*.js"
    - "**\$routes/**/*.js"
    - "**\$controllers/**/*.js"
    - "*.resolver.js"
  task_patterns:
    - "create * endpoint"
    - "implement * api"
    - "add * route"
  domains:
    - "backend"
    - "api"
capabilities:
  allowed_tools:
    - Read
    - Write
    - Edit
    - MultiEdit
    -...
`;

export class DevBackendApiAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "dev-backend-api",
    name: "dev-backend-api",
    description: "Agent skill for dev-backend-api - invoke with $agent-dev-backend-api",
    intents: ["DEV_BACKEND_API" as unknown as AgentIntent],
    skills: [
      {
        id: "dev-backend-api-skill",
        name: "Run dev-backend-api",
        description: "Agent skill for dev-backend-api - invoke with $agent-dev-backend-api",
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
