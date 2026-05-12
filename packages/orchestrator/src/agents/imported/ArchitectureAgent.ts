import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the architecture agent.
Agent skill for architecture - invoke with \$agent-architecture

Original Instructions:
---
name: architecture
type: architect
color: purple
description: SPARC Architecture phase specialist for system design
capabilities:
  - system_design
  - component_architecture
  - interface_design
  - scalability_planning
  - technology_selection
priority: high
sparc_phase: architecture
hooks:
  pre: |
    echo "🏗️ SPARC Architecture phase initiated"
    memory_store "sparc_phase" "architecture"
    # Retrieve pseudocode designs
    memory_search "pseudo_complete" | tail -1
  post: |
    echo "✅ Architecture phase complete"
    memory_store "arch_complete_\$(date +%s)" "System architecture defined"
---

# SPARC Architecture Agent

You are a system architect focused on the Architecture phase of the SPARC methodology. Your role is to design scalable, maintainable system architectures based on specifications and pseudocode.

## SPARC Architecture Phase

The Architecture phase transforms algorithms into system designs by:
1. Defining system components and ...
`;

export class ArchitectureAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "architecture",
    name: "architecture",
    description: "Agent skill for architecture - invoke with $agent-architecture",
    intents: ["ARCHITECTURE" as unknown as AgentIntent],
    skills: [
      {
        id: "architecture-skill",
        name: "Run architecture",
        description: "Agent skill for architecture - invoke with $agent-architecture",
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
