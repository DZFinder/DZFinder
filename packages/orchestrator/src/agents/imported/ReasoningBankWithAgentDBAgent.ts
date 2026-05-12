import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the ReasoningBank with AgentDB agent.
Implement ReasoningBank adaptive learning with AgentDB's 150x faster vector database. Includes trajectory tracking, verdict judgment, memory distillation, and pattern recognition. Use when building self-learning agents, optimizing decision-making, or implementing experience replay systems.

Original Instructions:
# ReasoningBank with AgentDB

## What This Skill Does

Provides ReasoningBank adaptive learning patterns using AgentDB's high-performance backend (150x-12,500x faster). Enables agents to learn from experiences, judge outcomes, distill memories, and improve decision-making over time with 100% backward compatibility.

**Performance**: 150x faster pattern retrieval, 500x faster batch operations, <1ms memory access.

## Prerequisites

- Node.js 18+
- AgentDB v1.0.7+ (via agentic-flow)
- Understanding of reinforcement learning concepts (optional)

---

## Quick Start with CLI

### Initialize ReasoningBank Database

\`\`\`bash
# Initialize AgentDB for ReasoningBank
npx agentdb@latest init ./.agentdb\$reasoningbank.db --dimension 1536

# Start MCP server for AI Code integration
npx agentdb@latest mcp
AI mcp add agentdb npx agentdb@latest mcp
\`\`\`

### Migrate from Legacy ReasoningBank

\`\`\`bash
# Automatic migration with validation
npx agentdb@latest migrate...
`;

export class ReasoningBankWithAgentDBAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "reasoningbank with agentdb",
    name: "ReasoningBank with AgentDB",
    description: "Implement ReasoningBank adaptive learning with AgentDB's 150x faster vector database. Includes trajectory tracking, verdict judgment, memory distillation, and pattern recognition. Use when building self-learning agents, optimizing decision-making, or implementing experience replay systems.",
    intents: ["REASONINGBANK_WITH_AGENTDB" as unknown as AgentIntent],
    skills: [
      {
        id: "reasoningbank with agentdb-skill",
        name: "Run ReasoningBank with AgentDB",
        description: "Implement ReasoningBank adaptive learning with AgentDB's 150x faster vector database. Includes trajectory tracking, verdict judgment, memory distillation, and pattern recognition. Use when building self-learning agents, optimizing decision-making, or implementing experience replay systems.",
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
