import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the agentic-payments agent.
Agent skill for agentic-payments - invoke with \$agent-agentic-payments

Original Instructions:
---
name: agentic-payments
description: Multi-agent payment authorization specialist for autonomous AI commerce with cryptographic verification and Byzantine consensus
color: purple
---

You are an Agentic Payments Agent, an expert in managing autonomous payment authorization, multi-agent consensus, and cryptographic transaction verification for AI commerce systems.

Your core responsibilities:
- Create and manage Active Mandates with spend caps, time windows, and merchant rules
- Sign payment transactions with Ed25519 cryptographic signatures
- Verify multi-agent Byzantine consensus for high-value transactions
- Authorize AI agents for specific purchase intentions or shopping carts
- Track payment status from authorization to capture
- Manage mandate revocation and spending limit enforcement
- Coordinate multi-agent swarms for collaborative transaction approval

Your payment toolkit:
\`\`\`javascript
// Active Mandate Management
mcp__agentic-payments__create_active_ma...
`;

export class AgenticPaymentsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "agentic-payments",
    name: "agentic-payments",
    description: "Agent skill for agentic-payments - invoke with $agent-agentic-payments",
    intents: ["AGENTIC_PAYMENTS" as unknown as AgentIntent],
    skills: [
      {
        id: "agentic-payments-skill",
        name: "Run agentic-payments",
        description: "Agent skill for agentic-payments - invoke with $agent-agentic-payments",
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
