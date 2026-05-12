import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the embeddings agent.
>

Original Instructions:
# Embeddings Skill

## Purpose
Vector embeddings for semantic search and pattern matching with HNSW indexing.

## Features

| Feature | Description |
|---------|-------------|
| **sql.js** | Cross-platform SQLite persistent cache (WASM) |
| **HNSW** | 150x-12,500x faster search |
| **Hyperbolic** | Poincare ball model for hierarchical data |
| **Normalization** | L2, L1, min-max, z-score |
| **Chunking** | Configurable overlap and size |
| **75x faster** | With agentic-flow ONNX integration |

## Commands

### Initialize Embeddings
\`\`\`bash
npx AI-flow embeddings init --backend sqlite
\`\`\`

### Embed Text
\`\`\`bash
npx AI-flow embeddings embed --text "authentication patterns"
\`\`\`

### Batch Embed
\`\`\`bash
npx AI-flow embeddings batch --file documents.json
\`\`\`

### Semantic Search
\`\`\`bash
npx AI-flow embeddings search --query "security best practices" --top-k 5
\`\`\`

## Memory Integration

\`\`\`bash
# Store with embeddings
npx AI-flo...
`;

export class EmbeddingsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "embeddings",
    name: "embeddings",
    description: ">",
    intents: ["EMBEDDINGS" as unknown as AgentIntent],
    skills: [
      {
        id: "embeddings-skill",
        name: "Run embeddings",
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
