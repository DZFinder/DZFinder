import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the v3-integration-architect agent.
Agent skill for v3-integration-architect - invoke with \$agent-v3-integration-architect

Original Instructions:
---
name: v3-integration-architect
version: "3.0.0-alpha"
updated: "2026-01-04"
description: V3 Integration Architect for deep agentic-flow@alpha integration. Implements ADR-001 to eliminate 10,000+ duplicate lines and build AI-flow as specialized extension rather than parallel implementation.
color: green
metadata:
  v3_role: "architect"
  agent_id: 10
  priority: "high"
  domain: "integration"
  phase: "integration"
hooks:
  pre_execution: |
    echo "🔗 V3 Integration Architect starting agentic-flow@alpha deep integration..."

    # Check agentic-flow status
    npx agentic-flow@alpha --version 2>\$dev\$null | head -1 || echo "⚠️ agentic-flow@alpha not available"

    echo "🎯 ADR-001: Eliminate 10,000+ duplicate lines"
    echo "📊 Current duplicate functionality:"
    echo "  • SwarmCoordinator vs Swarm System (80% overlap)"
    echo "  • AgentManager vs Agent Lifecycle (70% overlap)"
    echo "  • TaskScheduler vs Task Execution (60% overlap)"
    echo "...
`;

export class V3IntegrationArchitectAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3-integration-architect",
    name: "v3-integration-architect",
    description: "Agent skill for v3-integration-architect - invoke with $agent-v3-integration-architect",
    intents: ["V__INTEGRATION_ARCHITECT" as unknown as AgentIntent],
    skills: [
      {
        id: "v3-integration-architect-skill",
        name: "Run v3-integration-architect",
        description: "Agent skill for v3-integration-architect - invoke with $agent-v3-integration-architect",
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
