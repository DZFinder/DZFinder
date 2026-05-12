import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the flow-nexus-platform agent.
Comprehensive Flow Nexus platform management - authentication, sandboxes, app deployment, payments, and challenges

Original Instructions:
# Flow Nexus Platform Management

Comprehensive platform management for Flow Nexus - covering authentication, sandbox execution, app deployment, credit management, and coding challenges.

## Table of Contents
1. [Authentication & User Management](#authentication--user-management)
2. [Sandbox Management](#sandbox-management)
3. [App Store & Deployment](#app-store--deployment)
4. [Payments & Credits](#payments--credits)
5. [Challenges & Achievements](#challenges--achievements)
6. [Storage & Real-time](#storage--real-time)
7. [System Utilities](#system-utilities)

---

## Authentication & User Management

### Registration & Login

**Register New Account**
\`\`\`javascript
mcp__flow-nexus__user_register({
  email: "user@example.com",
  password: "secure_password",
  full_name: "Your Name",
  username: "unique_username" // optional
})
\`\`\`

**Login**
\`\`\`javascript
mcp__flow-nexus__user_login({
  email: "user@example.com",
  password: "your_password"
})
\`\`\`

...
`;

export class FlowNexusPlatformAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "flow-nexus-platform",
    name: "flow-nexus-platform",
    description: "Comprehensive Flow Nexus platform management - authentication, sandboxes, app deployment, payments, and challenges",
    intents: ["FLOW_NEXUS_PLATFORM" as unknown as AgentIntent],
    skills: [
      {
        id: "flow-nexus-platform-skill",
        name: "Run flow-nexus-platform",
        description: "Comprehensive Flow Nexus platform management - authentication, sandboxes, app deployment, payments, and challenges",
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
