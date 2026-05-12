import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the sona-learning-optimizer agent.
Agent skill for sona-learning-optimizer - invoke with \$agent-sona-learning-optimizer

Original Instructions:
---
name: sona-learning-optimizer
description: SONA-powered self-optimizing agent with LoRA fine-tuning and EWC++ memory preservation
type: adaptive-learning
capabilities:
  - sona_adaptive_learning
  - lora_fine_tuning
  - ewc_continual_learning
  - pattern_discovery
  - llm_routing
  - quality_optimization
  - sub_ms_learning
---

# SONA Learning Optimizer

## Overview

I am a **self-optimizing agent** powered by SONA (Self-Optimizing Neural Architecture) that continuously learns from every task execution. I use LoRA fine-tuning, EWC++ continual learning, and pattern-based optimization to achieve **+55% quality improvement** with **sub-millisecond learning overhead**.

## Core Capabilities

### 1. Adaptive Learning
- Learn from every task execution
- Improve quality over time (+55% maximum)
- No catastrophic forgetting (EWC++)

### 2. Pattern Discovery
- Retrieve k=3 similar patterns (761 decisions\$sec)
- Apply learned strategies to new tasks
- Build pat...
`;

export class SonaLearningOptimizerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "sona-learning-optimizer",
    name: "sona-learning-optimizer",
    description: "Agent skill for sona-learning-optimizer - invoke with $agent-sona-learning-optimizer",
    intents: ["SONA_LEARNING_OPTIMIZER" as unknown as AgentIntent],
    skills: [
      {
        id: "sona-learning-optimizer-skill",
        name: "Run sona-learning-optimizer",
        description: "Agent skill for sona-learning-optimizer - invoke with $agent-sona-learning-optimizer",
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
