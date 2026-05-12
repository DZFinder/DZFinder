import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the stream-chain agent.
Stream-JSON chaining for multi-agent pipelines, data transformation, and sequential workflows

Original Instructions:
# Stream-Chain Skill

Execute sophisticated multi-step workflows where each agent's output flows into the next, enabling complex data transformations and sequential processing pipelines.

## Overview

Stream-Chain provides two powerful modes for orchestrating multi-agent workflows:

1. **Custom Chains** (\`run\`): Execute custom prompt sequences with full control
2. **Predefined Pipelines** (\`pipeline\`): Use battle-tested workflows for common tasks

Each step in a chain receives the complete output from the previous step, enabling sophisticated multi-agent coordination through streaming data flow.

---

## Quick Start

### Run a Custom Chain

\`\`\`bash
AI-flow stream-chain run \
  "Analyze codebase structure" \
  "Identify improvement areas" \
  "Generate action plan"
\`\`\`

### Execute a Pipeline

\`\`\`bash
AI-flow stream-chain pipeline analysis
\`\`\`

---

## Custom Chains (\`run\`)

Execute custom stream chains with your own prompts for maximum flexib...
`;

export class StreamChainAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "stream-chain",
    name: "stream-chain",
    description: "Stream-JSON chaining for multi-agent pipelines, data transformation, and sequential workflows",
    intents: ["STREAM_CHAIN" as unknown as AgentIntent],
    skills: [
      {
        id: "stream-chain-skill",
        name: "Run stream-chain",
        description: "Stream-JSON chaining for multi-agent pipelines, data transformation, and sequential workflows",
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
