import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the AgentDB Vector Search agent.
Implement semantic vector search with AgentDB for intelligent document retrieval, similarity matching, and context-aware querying. Use when building RAG systems, semantic search engines, or intelligent knowledge bases.

Original Instructions:
# AgentDB Vector Search

## What This Skill Does

Implements vector-based semantic search using AgentDB's high-performance vector database with **150x-12,500x faster** operations than traditional solutions. Features HNSW indexing, quantization, and sub-millisecond search (<100µs).

## Prerequisites

- Node.js 18+
- AgentDB v1.0.7+ (via agentic-flow or standalone)
- OpenAI API key (for embeddings) or custom embedding model

## Quick Start with CLI

### Initialize Vector Database

\`\`\`bash
# Initialize with default dimensions (1536 for OpenAI ada-002)
npx agentdb@latest init .\$vectors.db

# Custom dimensions for different embedding models
npx agentdb@latest init .\$vectors.db --dimension 768  # sentence-transformers
npx agentdb@latest init .\$vectors.db --dimension 384  # all-MiniLM-L6-v2

# Use preset configurations
npx agentdb@latest init .\$vectors.db --preset small   # <10K vectors
npx agentdb@latest init .\$vectors.db --preset medium  # 10K-100K vectors
npx age...
`;

export class AgentDBVectorSearchAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "agentdb vector search",
    name: "AgentDB Vector Search",
    description: "Implement semantic vector search with AgentDB for intelligent document retrieval, similarity matching, and context-aware querying. Use when building RAG systems, semantic search engines, or intelligent knowledge bases.",
    intents: ["AGENTDB_VECTOR_SEARCH" as unknown as AgentIntent],
    skills: [
      {
        id: "agentdb vector search-skill",
        name: "Run AgentDB Vector Search",
        description: "Implement semantic vector search with AgentDB for intelligent document retrieval, similarity matching, and context-aware querying. Use when building RAG systems, semantic search engines, or intelligent knowledge bases.",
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
