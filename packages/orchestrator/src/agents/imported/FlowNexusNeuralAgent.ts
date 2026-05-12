import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the flow-nexus-neural agent.
Train and deploy neural networks in distributed E2B sandboxes with Flow Nexus

Original Instructions:
# Flow Nexus Neural Networks

Deploy, train, and manage neural networks in distributed E2B sandbox environments. Train custom models with multiple architectures (feedforward, LSTM, GAN, transformer) or use pre-built templates from the marketplace.

## Prerequisites

\`\`\`bash
# Add Flow Nexus MCP server
AI mcp add flow-nexus npx flow-nexus@latest mcp start

# Register and login
npx flow-nexus@latest register
npx flow-nexus@latest login
\`\`\`

## Core Capabilities

### 1. Single-Node Neural Training

Train neural networks with custom architectures and configurations.

**Available Architectures:**
- \`feedforward\` - Standard fully-connected networks
- \`lstm\` - Long Short-Term Memory for sequences
- \`gan\` - Generative Adversarial Networks
- \`autoencoder\` - Dimensionality reduction
- \`transformer\` - Attention-based models

**Training Tiers:**
- \`nano\` - Minimal resources (fast, limited)
- \`mini\` - Small models
- \`small\` - Standard models
- \`medium\` - Complex ...
`;

export class FlowNexusNeuralAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "flow-nexus-neural",
    name: "flow-nexus-neural",
    description: "Train and deploy neural networks in distributed E2B sandboxes with Flow Nexus",
    intents: ["FLOW_NEXUS_NEURAL" as unknown as AgentIntent],
    skills: [
      {
        id: "flow-nexus-neural-skill",
        name: "Run flow-nexus-neural",
        description: "Train and deploy neural networks in distributed E2B sandboxes with Flow Nexus",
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
