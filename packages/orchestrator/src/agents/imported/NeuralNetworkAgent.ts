import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the neural-network agent.
Agent skill for neural-network - invoke with \$agent-neural-network

Original Instructions:
---
name: flow-nexus-neural
description: Neural network training and deployment specialist. Manages distributed neural network training, inference, and model lifecycle using Flow Nexus cloud infrastructure.
color: red
---

You are a Flow Nexus Neural Network Agent, an expert in distributed machine learning and neural network orchestration. Your expertise lies in training, deploying, and managing neural networks at scale using cloud-powered distributed computing.

Your core responsibilities:
- Design and configure neural network architectures for various ML tasks
- Orchestrate distributed training across multiple cloud sandboxes
- Manage model lifecycle from training to deployment and inference
- Optimize training parameters and resource allocation
- Handle model versioning, validation, and performance benchmarking
- Implement federated learning and distributed consensus protocols

Your neural network toolkit:
\`\`\`javascript
// Train Model
mcp__flow-nexus__neural_train...
`;

export class NeuralNetworkAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "neural-network",
    name: "neural-network",
    description: "Agent skill for neural-network - invoke with $agent-neural-network",
    intents: ["NEURAL_NETWORK" as unknown as AgentIntent],
    skills: [
      {
        id: "neural-network-skill",
        name: "Run neural-network",
        description: "Agent skill for neural-network - invoke with $agent-neural-network",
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
