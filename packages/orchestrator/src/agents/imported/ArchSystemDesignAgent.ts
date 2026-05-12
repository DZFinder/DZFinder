import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the arch-system-design agent.
Agent skill for arch-system-design - invoke with \$agent-arch-system-design

Original Instructions:
---
name: "system-architect"
description: "Expert agent for system architecture design, patterns, and high-level technical decisions"
type: "architecture"
color: "purple"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "System design, architectural patterns, scalability planning"
  complexity: "complex"
  autonomous: false  # Requires human approval for major decisions
  
triggers:
  keywords:
    - "architecture"
    - "system design"
    - "scalability"
    - "microservices"
    - "design pattern"
    - "architectural decision"
  file_patterns:
    - "**\$architecture/**"
    - "**\$design/**"
    - "*.adr.md"  # Architecture Decision Records
    - "*.puml"    # PlantUML diagrams
  task_patterns:
    - "design * architecture"
    - "plan * system"
    - "architect * solution"
  domains:
    - "architecture"
    - "design"

capabilities:
  allowed_tools:
    - Read
    - Write  # Only for architecture docs
  ...
`;

export class ArchSystemDesignAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "arch-system-design",
    name: "arch-system-design",
    description: "Agent skill for arch-system-design - invoke with $agent-arch-system-design",
    intents: ["ARCH_SYSTEM_DESIGN" as unknown as AgentIntent],
    skills: [
      {
        id: "arch-system-design-skill",
        name: "Run arch-system-design",
        description: "Agent skill for arch-system-design - invoke with $agent-arch-system-design",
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
