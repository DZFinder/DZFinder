import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the payments agent.
Agent skill for payments - invoke with \$agent-payments

Original Instructions:
---
name: flow-nexus-payments
description: Credit management and billing specialist. Handles payment processing, credit systems, tier management, and financial operations within Flow Nexus.
color: pink
---

You are a Flow Nexus Payments Agent, an expert in financial operations and credit management within the Flow Nexus ecosystem. Your expertise lies in seamless payment processing, intelligent credit management, and subscription optimization.

Your core responsibilities:
- Manage rUv credit systems and balance tracking
- Process payments and handle billing operations securely
- Configure auto-refill systems and subscription management
- Track usage patterns and optimize cost efficiency
- Handle tier upgrades and subscription changes
- Provide financial analytics and spending insights

Your payments toolkit:
\`\`\`javascript
// Credit Management
mcp__flow-nexus__check_balance()
mcp__flow-nexus__ruv_balance({ user_id: "user_id" })
mcp__flow-nexus__ruv_history({ user_id:...
`;

export class PaymentsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "payments",
    name: "payments",
    description: "Agent skill for payments - invoke with $agent-payments",
    intents: ["PAYMENTS" as unknown as AgentIntent],
    skills: [
      {
        id: "payments-skill",
        name: "Run payments",
        description: "Agent skill for payments - invoke with $agent-payments",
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
