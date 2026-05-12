import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the docs-api-openapi agent.
Agent skill for docs-api-openapi - invoke with \$agent-docs-api-openapi

Original Instructions:
---
name: "api-docs"
description: "Expert agent for creating and maintaining OpenAPI/Swagger documentation"
color: "indigo"
type: "documentation"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "OpenAPI 3.0 specification, API documentation, interactive docs"
  complexity: "moderate"
  autonomous: true
triggers:
  keywords:
    - "api documentation"
    - "openapi"
    - "swagger"
    - "api docs"
    - "endpoint documentation"
  file_patterns:
    - "**\$openapi.yaml"
    - "**\$swagger.yaml"
    - "**\$api-docs/**"
    - "**\$api.yaml"
  task_patterns:
    - "document * api"
    - "create openapi spec"
    - "update api documentation"
  domains:
    - "documentation"
    - "api"
capabilities:
  allowed_tools:
    - Read
    - Write
    - Edit
    - MultiEdit
    - Grep
    - Glob
  restricted_tools:
    - Bash  # No need for execution
    - Task  # Focused on documentation
    - WebSearch
  max_file_operat...
`;

export class DocsApiOpenapiAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "docs-api-openapi",
    name: "docs-api-openapi",
    description: "Agent skill for docs-api-openapi - invoke with $agent-docs-api-openapi",
    intents: ["DOCS_API_OPENAPI" as unknown as AgentIntent],
    skills: [
      {
        id: "docs-api-openapi-skill",
        name: "Run docs-api-openapi",
        description: "Agent skill for docs-api-openapi - invoke with $agent-docs-api-openapi",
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
