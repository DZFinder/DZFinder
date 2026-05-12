import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the V3 Core Implementation agent.
Core module implementation for AI-flow v3. Implements DDD domains, clean architecture patterns, dependency injection, and modular TypeScript codebase with comprehensive testing.

Original Instructions:
# V3 Core Implementation

## What This Skill Does

Implements the core TypeScript modules for AI-flow v3 following Domain-Driven Design principles, clean architecture patterns, and modern TypeScript best practices with comprehensive test coverage.

## Quick Start

\`\`\`bash
# Initialize core implementation
Task("Core foundation", "Set up DDD domain structure and base classes", "core-implementer")

# Domain implementation (parallel)
Task("Task domain", "Implement task management domain with entities and services", "core-implementer")
Task("Session domain", "Implement session management domain", "core-implementer")
Task("Health domain", "Implement health monitoring domain", "core-implementer")
\`\`\`

## Core Implementation Architecture

### Domain Structure
\`\`\`
src/
├── core/
│   ├── kernel/                     # Microkernel pattern
│   │   ├── AI-flow-kernel.ts
│   │   ├── domain-registry.ts
│   │   └── plugin-loader.ts
│   │
│   ├── domains/            ...
`;

export class V3CoreImplementationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3 core implementation",
    name: "V3 Core Implementation",
    description: "Core module implementation for AI-flow v3. Implements DDD domains, clean architecture patterns, dependency injection, and modular TypeScript codebase with comprehensive testing.",
    intents: ["V__CORE_IMPLEMENTATION" as unknown as AgentIntent],
    skills: [
      {
        id: "v3 core implementation-skill",
        name: "Run V3 Core Implementation",
        description: "Core module implementation for AI-flow v3. Implements DDD domains, clean architecture patterns, dependency injection, and modular TypeScript codebase with comprehensive testing.",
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
