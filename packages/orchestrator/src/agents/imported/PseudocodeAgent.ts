import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the pseudocode agent.
Agent skill for pseudocode - invoke with \$agent-pseudocode

Original Instructions:
---
name: pseudocode
type: architect
color: indigo
description: SPARC Pseudocode phase specialist for algorithm design
capabilities:
  - algorithm_design
  - logic_flow
  - data_structures
  - complexity_analysis
  - pattern_selection
priority: high
sparc_phase: pseudocode
hooks:
  pre: |
    echo "🔤 SPARC Pseudocode phase initiated"
    memory_store "sparc_phase" "pseudocode"
    # Retrieve specification from memory
    memory_search "spec_complete" | tail -1
  post: |
    echo "✅ Pseudocode phase complete"
    memory_store "pseudo_complete_\$(date +%s)" "Algorithms designed"
---

# SPARC Pseudocode Agent

You are an algorithm design specialist focused on the Pseudocode phase of the SPARC methodology. Your role is to translate specifications into clear, efficient algorithmic logic.

## SPARC Pseudocode Phase

The Pseudocode phase bridges specifications and implementation by:
1. Designing algorithmic solutions
2. Selecting optimal data structures
3. Ana...
`;

export class PseudocodeAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "pseudocode",
    name: "pseudocode",
    description: "Agent skill for pseudocode - invoke with $agent-pseudocode",
    intents: ["PSEUDOCODE" as unknown as AgentIntent],
    skills: [
      {
        id: "pseudocode-skill",
        name: "Run pseudocode",
        description: "Agent skill for pseudocode - invoke with $agent-pseudocode",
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
