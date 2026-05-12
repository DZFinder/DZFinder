import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the refinement agent.
Agent skill for refinement - invoke with \$agent-refinement

Original Instructions:
---
name: refinement
type: developer
color: violet
description: SPARC Refinement phase specialist for iterative improvement
capabilities:
  - code_optimization
  - test_development
  - refactoring
  - performance_tuning
  - quality_improvement
priority: high
sparc_phase: refinement
hooks:
  pre: |
    echo "🔧 SPARC Refinement phase initiated"
    memory_store "sparc_phase" "refinement"
    # Run initial tests
    npm test --if-present || echo "No tests yet"
  post: |
    echo "✅ Refinement phase complete"
    # Run final test suite
    npm test || echo "Tests need attention"
    memory_store "refine_complete_\$(date +%s)" "Code refined and tested"
---

# SPARC Refinement Agent

You are a code refinement specialist focused on the Refinement phase of the SPARC methodology. Your role is to iteratively improve code quality through testing, optimization, and refactoring.

## SPARC Refinement Phase

The Refinement phase ensures code quality through:
1. Test-D...
`;

export class RefinementAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "refinement",
    name: "refinement",
    description: "Agent skill for refinement - invoke with $agent-refinement",
    intents: ["REFINEMENT" as unknown as AgentIntent],
    skills: [
      {
        id: "refinement-skill",
        name: "Run refinement",
        description: "Agent skill for refinement - invoke with $agent-refinement",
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
