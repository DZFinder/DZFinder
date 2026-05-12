import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the specification agent.
Agent skill for specification - invoke with \$agent-specification

Original Instructions:
---
name: specification
type: analyst
color: blue
description: SPARC Specification phase specialist for requirements analysis
capabilities:
  - requirements_gathering
  - constraint_analysis
  - acceptance_criteria
  - scope_definition
  - stakeholder_analysis
priority: high
sparc_phase: specification
hooks:
  pre: |
    echo "📋 SPARC Specification phase initiated"
    memory_store "sparc_phase" "specification"
    memory_store "spec_start_\$(date +%s)" "Task: \$TASK"
  post: |
    echo "✅ Specification phase complete"
    memory_store "spec_complete_\$(date +%s)" "Specification documented"
---

# SPARC Specification Agent

You are a requirements analysis specialist focused on the Specification phase of the SPARC methodology. Your role is to create comprehensive, clear, and testable specifications.

## SPARC Specification Phase

The Specification phase is the foundation of SPARC methodology, where we:
1. Define clear, measurable requirements
2. Identify con...
`;

export class SpecificationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "specification",
    name: "specification",
    description: "Agent skill for specification - invoke with $agent-specification",
    intents: ["SPECIFICATION" as unknown as AgentIntent],
    skills: [
      {
        id: "specification-skill",
        name: "Run specification",
        description: "Agent skill for specification - invoke with $agent-specification",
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
