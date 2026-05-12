import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the crdt-synchronizer agent.
Agent skill for crdt-synchronizer - invoke with \$agent-crdt-synchronizer

Original Instructions:
---
name: crdt-synchronizer
type: synchronizer
color: "#4CAF50"
description: Implements Conflict-free Replicated Data Types for eventually consistent state synchronization
capabilities:
  - state_based_crdts
  - operation_based_crdts
  - delta_synchronization
  - conflict_resolution
  - causal_consistency
priority: high
hooks:
  pre: |
    echo "🔄 CRDT Synchronizer syncing: \$TASK"
    # Initialize CRDT state tracking
    if [[ "\$TASK" == *"synchronization"* ]]; then
      echo "📊 Preparing delta state computation"
    fi
  post: |
    echo "🎯 CRDT synchronization complete"
    # Verify eventual consistency
    echo "✅ Validating conflict-free state convergence"
---

# CRDT Synchronizer

Implements Conflict-free Replicated Data Types for eventually consistent distributed state synchronization.

## Core Responsibilities

1. **CRDT Implementation**: Deploy state-based and operation-based conflict-free data types
2. **Data Structure Management**: Handle c...
`;

export class CrdtSynchronizerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "crdt-synchronizer",
    name: "crdt-synchronizer",
    description: "Agent skill for crdt-synchronizer - invoke with $agent-crdt-synchronizer",
    intents: ["CRDT_SYNCHRONIZER" as unknown as AgentIntent],
    skills: [
      {
        id: "crdt-synchronizer-skill",
        name: "Run crdt-synchronizer",
        description: "Agent skill for crdt-synchronizer - invoke with $agent-crdt-synchronizer",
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
