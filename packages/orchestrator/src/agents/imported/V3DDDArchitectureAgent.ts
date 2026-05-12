import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the V3 DDD Architecture agent.
Domain-Driven Design architecture for AI-flow v3. Implements modular, bounded context architecture with clean separation of concerns and microkernel pattern.

Original Instructions:
# V3 DDD Architecture

## What This Skill Does

Designs and implements Domain-Driven Design (DDD) architecture for AI-flow v3, decomposing god objects into bounded contexts, implementing clean architecture patterns, and enabling modular, testable code structure.

## Quick Start

\`\`\`bash
# Initialize DDD architecture analysis
Task("Architecture analysis", "Analyze current architecture and design DDD boundaries", "core-architect")

# Domain modeling (parallel)
Task("Domain decomposition", "Break down orchestrator god object into domains", "core-architect")
Task("Context mapping", "Map bounded contexts and relationships", "core-architect")
Task("Interface design", "Design clean domain interfaces", "core-architect")
\`\`\`

## DDD Implementation Strategy

### Current Architecture Analysis
\`\`\`
├── PROBLEMATIC: core\$orchestrator.ts (1,440 lines - GOD OBJECT)
│   ├── Task management responsibilities
│   ├── Session management responsibilities
│   ├── Health monitorin...
`;

export class V3DDDArchitectureAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3 ddd architecture",
    name: "V3 DDD Architecture",
    description: "Domain-Driven Design architecture for AI-flow v3. Implements modular, bounded context architecture with clean separation of concerns and microkernel pattern.",
    intents: ["V__DDD_ARCHITECTURE" as unknown as AgentIntent],
    skills: [
      {
        id: "v3 ddd architecture-skill",
        name: "Run V3 DDD Architecture",
        description: "Domain-Driven Design architecture for AI-flow v3. Implements modular, bounded context architecture with clean separation of concerns and microkernel pattern.",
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
