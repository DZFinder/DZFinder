import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the v3-memory-specialist agent.
Agent skill for v3-memory-specialist - invoke with \$agent-v3-memory-specialist

Original Instructions:
---
name: v3-memory-specialist
version: "3.0.0-alpha"
updated: "2026-01-04"
description: V3 Memory Specialist for unifying 6+ memory systems into AgentDB with HNSW indexing. Implements ADR-006 (Unified Memory Service) and ADR-009 (Hybrid Memory Backend) to achieve 150x-12,500x search improvements.
color: cyan
metadata:
  v3_role: "specialist"
  agent_id: 7
  priority: "high"
  domain: "memory"
  phase: "core_systems"
hooks:
  pre_execution: |
    echo "🧠 V3 Memory Specialist starting memory system unification..."

    # Check current memory systems
    echo "📊 Current memory systems to unify:"
    echo "  - MemoryManager (legacy)"
    echo "  - DistributedMemorySystem"
    echo "  - SwarmMemory"
    echo "  - AdvancedMemoryManager"
    echo "  - SQLiteBackend"
    echo "  - MarkdownBackend"
    echo "  - HybridBackend"

    # Check AgentDB integration status
    npx agentic-flow@alpha --version 2>\$dev\$null | head -1 || echo "⚠️ agentic-flow@alpha not detect...
`;

export class V3MemorySpecialistAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3-memory-specialist",
    name: "v3-memory-specialist",
    description: "Agent skill for v3-memory-specialist - invoke with $agent-v3-memory-specialist",
    intents: ["V__MEMORY_SPECIALIST" as unknown as AgentIntent],
    skills: [
      {
        id: "v3-memory-specialist-skill",
        name: "Run v3-memory-specialist",
        description: "Agent skill for v3-memory-specialist - invoke with $agent-v3-memory-specialist",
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
