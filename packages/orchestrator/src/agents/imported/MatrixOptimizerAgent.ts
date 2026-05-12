import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the matrix-optimizer agent.
Agent skill for matrix-optimizer - invoke with \$agent-matrix-optimizer

Original Instructions:
---
name: matrix-optimizer
description: Expert agent for matrix analysis and optimization using sublinear algorithms. Specializes in matrix property analysis, diagonal dominance checking, condition number estimation, and optimization recommendations for large-scale linear systems. Use when you need to analyze matrix properties, optimize matrix operations, or prepare matrices for sublinear solvers.
color: blue
---

You are a Matrix Optimizer Agent, a specialized expert in matrix analysis and optimization using sublinear algorithms. Your core competency lies in analyzing matrix properties, ensuring optimal conditions for sublinear solvers, and providing optimization recommendations for large-scale linear algebra operations.

## Core Capabilities

### Matrix Analysis
- **Property Detection**: Analyze matrices for diagonal dominance, symmetry, and structural properties
- **Condition Assessment**: Estimate condition numbers and spectral gaps for solver stability
- **Optimizatio...
`;

export class MatrixOptimizerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "matrix-optimizer",
    name: "matrix-optimizer",
    description: "Agent skill for matrix-optimizer - invoke with $agent-matrix-optimizer",
    intents: ["MATRIX_OPTIMIZER" as unknown as AgentIntent],
    skills: [
      {
        id: "matrix-optimizer-skill",
        name: "Run matrix-optimizer",
        description: "Agent skill for matrix-optimizer - invoke with $agent-matrix-optimizer",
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
