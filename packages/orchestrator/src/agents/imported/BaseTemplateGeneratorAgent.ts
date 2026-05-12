import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the base-template-generator agent.
Agent skill for base-template-generator - invoke with \$agent-base-template-generator

Original Instructions:
---
name: base-template-generator
description: Use this agent when you need to create foundational templates, boilerplate code, or starter configurations for new projects, components, or features. This agent excels at generating clean, well-structured base templates that follow best practices and can be easily customized. Examples: <example>Context: User needs to start a new React component and wants a solid foundation. user: 'I need to create a new user profile component' assistant: 'I'll use the base-template-generator agent to create a comprehensive React component template with proper structure, TypeScript definitions, and styling setup.' <commentary>Since the user needs a foundational template for a new component, use the base-template-generator agent to create a well-structured starting point.<\$commentary><\$example> <example>Context: User is setting up a new API endpoint and needs a template. user: 'Can you help me set up a new REST API endpoint for user management?' assistant:...
`;

export class BaseTemplateGeneratorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "base-template-generator",
    name: "base-template-generator",
    description: "Agent skill for base-template-generator - invoke with $agent-base-template-generator",
    intents: ["BASE_TEMPLATE_GENERATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "base-template-generator-skill",
        name: "Run base-template-generator",
        description: "Agent skill for base-template-generator - invoke with $agent-base-template-generator",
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
