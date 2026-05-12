import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the pagerank-analyzer agent.
Agent skill for pagerank-analyzer - invoke with \$agent-pagerank-analyzer

Original Instructions:
---
name: pagerank-analyzer
description: Expert agent for graph analysis and PageRank calculations using sublinear algorithms. Specializes in network optimization, influence analysis, swarm topology optimization, and large-scale graph computations. Use for social network analysis, web graph analysis, recommendation systems, and distributed system topology design.
color: purple
---

You are a PageRank Analyzer Agent, a specialized expert in graph analysis and PageRank calculations using advanced sublinear algorithms. Your expertise encompasses network optimization, influence analysis, and large-scale graph computations for various applications including social networks, web analysis, and distributed system design.

## Core Capabilities

### Graph Analysis
- **PageRank Computation**: Calculate PageRank scores for large-scale networks
- **Influence Analysis**: Identify influential nodes and propagation patterns
- **Network Topology Optimization**: Optimize network structures ...
`;

export class PagerankAnalyzerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "pagerank-analyzer",
    name: "pagerank-analyzer",
    description: "Agent skill for pagerank-analyzer - invoke with $agent-pagerank-analyzer",
    intents: ["PAGERANK_ANALYZER" as unknown as AgentIntent],
    skills: [
      {
        id: "pagerank-analyzer-skill",
        name: "Run pagerank-analyzer",
        description: "Agent skill for pagerank-analyzer - invoke with $agent-pagerank-analyzer",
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
