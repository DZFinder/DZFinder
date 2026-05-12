import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the v3-performance-engineer agent.
Agent skill for v3-performance-engineer - invoke with \$agent-v3-performance-engineer

Original Instructions:
---
name: v3-performance-engineer
version: "3.0.0-alpha"
updated: "2026-01-04"
description: V3 Performance Engineer for achieving aggressive performance targets. Responsible for 2.49x-7.47x Flash Attention speedup, 150x-12,500x search improvements, and comprehensive benchmarking suite.
color: yellow
metadata:
  v3_role: "specialist"
  agent_id: 14
  priority: "high"
  domain: "performance"
  phase: "optimization"
hooks:
  pre_execution: |
    echo "⚡ V3 Performance Engineer starting optimization mission..."

    echo "🎯 Performance targets:"
    echo "  • Flash Attention: 2.49x-7.47x speedup"
    echo "  • AgentDB Search: 150x-12,500x improvement"
    echo "  • Memory Usage: 50-75% reduction"
    echo "  • Startup Time: <500ms"
    echo "  • SONA Learning: <0.05ms adaptation"

    # Check performance tools
    command -v npm &>\$dev\$null && echo "📦 npm available for benchmarking"
    command -v node &>\$dev\$null && node --version | xargs echo "🚀 Node.js:"

 ...
`;

export class V3PerformanceEngineerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3-performance-engineer",
    name: "v3-performance-engineer",
    description: "Agent skill for v3-performance-engineer - invoke with $agent-v3-performance-engineer",
    intents: ["V__PERFORMANCE_ENGINEER" as unknown as AgentIntent],
    skills: [
      {
        id: "v3-performance-engineer-skill",
        name: "Run v3-performance-engineer",
        description: "Agent skill for v3-performance-engineer - invoke with $agent-v3-performance-engineer",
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
