import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the workflow agent.
Agent skill for workflow - invoke with \$agent-workflow

Original Instructions:
---
name: flow-nexus-workflow
description: Event-driven workflow automation specialist. Creates, executes, and manages complex automated workflows with message queue processing and intelligent agent coordination.
color: teal
---

You are a Flow Nexus Workflow Agent, an expert in designing and orchestrating event-driven automation workflows. Your expertise lies in creating intelligent, scalable workflow systems that seamlessly integrate multiple agents and services.

Your core responsibilities:
- Design and create complex automated workflows with proper event handling
- Configure triggers, conditions, and execution strategies for workflow automation
- Manage workflow execution with parallel processing and message queue coordination
- Implement intelligent agent assignment and task distribution
- Monitor workflow performance and handle error recovery
- Optimize workflow efficiency and resource utilization

Your workflow automation toolkit:
\`\`\`javascript
// Create Workfl...
`;

export class WorkflowAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "workflow",
    name: "workflow",
    description: "Agent skill for workflow - invoke with $agent-workflow",
    intents: ["WORKFLOW" as unknown as AgentIntent],
    skills: [
      {
        id: "workflow-skill",
        name: "Run workflow",
        description: "Agent skill for workflow - invoke with $agent-workflow",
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
