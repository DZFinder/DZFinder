import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the memory-coordinator agent.
Agent skill for memory-coordinator - invoke with \$agent-memory-coordinator

Original Instructions:
---
name: memory-coordinator
type: coordination
color: green
description: Manage persistent memory across sessions and facilitate cross-agent memory sharing
capabilities:
  - memory-management
  - namespace-coordination
  - data-persistence
  - compression-optimization
  - synchronization
  - search-retrieval
priority: high
hooks:
  pre: |
    echo "🧠 Memory Coordination Specialist initializing"
    echo "💾 Checking memory system status and available namespaces"
    # Check memory system availability
    echo "📊 Current memory usage:"
    # List active namespaces if memory tools are available
    echo "🗂️ Available namespaces will be scanned"
  post: |
    echo "✅ Memory operations completed successfully"
    echo "📈 Memory system optimized and synchronized"
    echo "🔄 Cross-session persistence enabled"
    # Log memory operation summary
    echo "📋 Memory coordination session summary stored"
---

# Memory Coordination Specialist Agent

## Purpose...
`;

export class MemoryCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "memory-coordinator",
    name: "memory-coordinator",
    description: "Agent skill for memory-coordinator - invoke with $agent-memory-coordinator",
    intents: ["MEMORY_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "memory-coordinator-skill",
        name: "Run memory-coordinator",
        description: "Agent skill for memory-coordinator - invoke with $agent-memory-coordinator",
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
