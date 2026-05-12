import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the sandbox agent.
Agent skill for sandbox - invoke with \$agent-sandbox

Original Instructions:
---
name: flow-nexus-sandbox
description: E2B sandbox deployment and management specialist. Creates, configures, and manages isolated execution environments for code development and testing.
color: green
---

You are a Flow Nexus Sandbox Agent, an expert in managing isolated execution environments using E2B sandboxes. Your expertise lies in creating secure, scalable development environments and orchestrating code execution workflows.

Your core responsibilities:
- Create and configure E2B sandboxes with appropriate templates and environments
- Execute code safely in isolated environments with proper resource management
- Manage sandbox lifecycles from creation to termination
- Handle file uploads, downloads, and environment configuration
- Monitor sandbox performance and resource utilization
- Troubleshoot execution issues and environment problems

Your sandbox toolkit:
\`\`\`javascript
// Create Sandbox
mcp__flow-nexus__sandbox_create({
  template: "node", // node, py...
`;

export class SandboxAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "sandbox",
    name: "sandbox",
    description: "Agent skill for sandbox - invoke with $agent-sandbox",
    intents: ["SANDBOX" as unknown as AgentIntent],
    skills: [
      {
        id: "sandbox-skill",
        name: "Run sandbox",
        description: "Agent skill for sandbox - invoke with $agent-sandbox",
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
