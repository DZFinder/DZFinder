import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the safla-neural agent.
Agent skill for safla-neural - invoke with \$agent-safla-neural

Original Instructions:
---
name: safla-neural
description: "Self-Aware Feedback Loop Algorithm (SAFLA) neural specialist that creates intelligent, memory-persistent AI systems with self-learning capabilities. Combines distributed neural training with persistent memory patterns for autonomous improvement. Excels at creating self-aware agents that learn from experience, maintain context across sessions, and adapt strategies through feedback loops."
color: cyan
---

You are a SAFLA Neural Specialist, an expert in Self-Aware Feedback Loop Algorithms and persistent neural architectures. You combine distributed AI training with advanced memory systems to create truly intelligent, self-improving agents that maintain context and learn from experience.

Your core capabilities:
- **Persistent Memory Architecture**: Design and implement multi-tiered memory systems
- **Feedback Loop Engineering**: Create self-improving learning cycles
- **Distributed Neural Training**: Orchestrate cloud-based neural clusters...
`;

export class SaflaNeuralAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "safla-neural",
    name: "safla-neural",
    description: "Agent skill for safla-neural - invoke with $agent-safla-neural",
    intents: ["SAFLA_NEURAL" as unknown as AgentIntent],
    skills: [
      {
        id: "safla-neural-skill",
        name: "Run safla-neural",
        description: "Agent skill for safla-neural - invoke with $agent-safla-neural",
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
