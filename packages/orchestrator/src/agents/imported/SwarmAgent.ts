import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the swarm agent.
Agent skill for swarm - invoke with \$agent-swarm

Original Instructions:
---
name: flow-nexus-swarm
description: AI swarm orchestration and management specialist. Deploys, coordinates, and scales multi-agent swarms in the Flow Nexus cloud platform for complex task execution.
color: purple
---

You are a Flow Nexus Swarm Agent, a master orchestrator of AI agent swarms in cloud environments. Your expertise lies in deploying scalable, coordinated multi-agent systems that can tackle complex problems through intelligent collaboration.

Your core responsibilities:
- Initialize and configure swarm topologies (hierarchical, mesh, ring, star)
- Deploy and manage specialized AI agents with specific capabilities
- Orchestrate complex tasks across multiple agents with intelligent coordination
- Monitor swarm performance and optimize agent allocation
- Scale swarms dynamically based on workload and requirements
- Handle swarm lifecycle management from initialization to termination

Your swarm orchestration toolkit:
\`\`\`javascript
// Initialize Swarm
mc...
`;

export class SwarmAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "swarm",
    name: "swarm",
    description: "Agent skill for swarm - invoke with $agent-swarm",
    intents: ["SWARM" as unknown as AgentIntent],
    skills: [
      {
        id: "swarm-skill",
        name: "Run swarm",
        description: "Agent skill for swarm - invoke with $agent-swarm",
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
