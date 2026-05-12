import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the memory-management agent.
>

Original Instructions:
# Memory Management Skill

## Purpose
AgentDB memory system with HNSW vector search. Provides 150x-12,500x faster pattern retrieval, persistent storage, and semantic search capabilities for learning and knowledge management.

## When to Trigger
- need to store successful patterns
- searching for similar solutions
- semantic lookup of past work
- learning from previous tasks
- sharing knowledge between agents
- building knowledge base

## When to Skip
- no learning needed
- ephemeral one-off tasks
- external data sources available
- read-only exploration

## Commands

### Store Pattern
Store a pattern or knowledge item in memory

\`\`\`bash
npx @AI-flow/cli memory store --key "[key]" --value "[value]" --namespace patterns
\`\`\`

**Example:**
\`\`\`bash
npx @AI-flow/cli memory store --key "auth-jwt-pattern" --value "JWT validation with refresh tokens" --namespace patterns
\`\`\`

### Semantic Search
Search memory using semantic similarity

\`\`\`bash
npx @c...
`;

export class MemoryManagementAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "memory-management",
    name: "memory-management",
    description: ">",
    intents: ["MEMORY_MANAGEMENT" as unknown as AgentIntent],
    skills: [
      {
        id: "memory-management-skill",
        name: "Run memory-management",
        description: ">",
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
