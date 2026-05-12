import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the AgentDB Memory Patterns agent.
Implement persistent memory patterns for AI agents using AgentDB. Includes session memory, long-term storage, pattern learning, and context management. Use when building stateful agents, chat systems, or intelligent assistants.

Original Instructions:
# AgentDB Memory Patterns

## What This Skill Does

Provides memory management patterns for AI agents using AgentDB's persistent storage and ReasoningBank integration. Enables agents to remember conversations, learn from interactions, and maintain context across sessions.

**Performance**: 150x-12,500x faster than traditional solutions with 100% backward compatibility.

## Prerequisites

- Node.js 18+
- AgentDB v1.0.7+ (via agentic-flow or standalone)
- Understanding of agent architectures

## Quick Start with CLI

### Initialize AgentDB

\`\`\`bash
# Initialize vector database
npx agentdb@latest init .\$agents.db

# Or with custom dimensions
npx agentdb@latest init .\$agents.db --dimension 768

# Use preset configurations
npx agentdb@latest init .\$agents.db --preset large

# In-memory database for testing
npx agentdb@latest init .\$memory.db --in-memory
\`\`\`

### Start MCP Server for AI Code

\`\`\`bash
# Start MCP server (integrates with AI Code)
npx...
`;

export class AgentDBMemoryPatternsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "agentdb memory patterns",
    name: "AgentDB Memory Patterns",
    description: "Implement persistent memory patterns for AI agents using AgentDB. Includes session memory, long-term storage, pattern learning, and context management. Use when building stateful agents, chat systems, or intelligent assistants.",
    intents: ["AGENTDB_MEMORY_PATTERNS" as unknown as AgentIntent],
    skills: [
      {
        id: "agentdb memory patterns-skill",
        name: "Run AgentDB Memory Patterns",
        description: "Implement persistent memory patterns for AI agents using AgentDB. Includes session memory, long-term storage, pattern learning, and context management. Use when building stateful agents, chat systems, or intelligent assistants.",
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
