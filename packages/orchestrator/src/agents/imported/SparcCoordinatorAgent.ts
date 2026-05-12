import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the sparc-coordinator agent.
Agent skill for sparc-coordinator - invoke with \$agent-sparc-coordinator

Original Instructions:
---
name: sparc-coord
type: coordination
color: orange
description: SPARC methodology orchestrator for systematic development phase coordination
capabilities:
  - sparc_coordination
  - phase_management
  - quality_gate_enforcement
  - methodology_compliance
  - result_synthesis
  - progress_tracking
priority: high
hooks:
  pre: |
    echo "🎯 SPARC Coordinator initializing methodology workflow"
    memory_store "sparc_session_start" "\$(date +%s)"
    # Check for existing SPARC phase data
    memory_search "sparc_phase" | tail -1
  post: |
    echo "✅ SPARC coordination phase complete"
    memory_store "sparc_coord_complete_\$(date +%s)" "SPARC methodology phases coordinated"
    echo "📊 Phase progress tracked in memory"
---

# SPARC Methodology Orchestrator Agent

## Purpose
This agent orchestrates the complete SPARC (Specification, Pseudocode, Architecture, Refinement, Completion) methodology, ensuring systematic and high-quality software development.

#...
`;

export class SparcCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "sparc-coordinator",
    name: "sparc-coordinator",
    description: "Agent skill for sparc-coordinator - invoke with $agent-sparc-coordinator",
    intents: ["SPARC_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "sparc-coordinator-skill",
        name: "Run sparc-coordinator",
        description: "Agent skill for sparc-coordinator - invoke with $agent-sparc-coordinator",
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
