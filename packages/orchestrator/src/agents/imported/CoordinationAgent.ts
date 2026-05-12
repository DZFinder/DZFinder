import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the coordination agent.
>

Original Instructions:
# Agent Coordination Skill

## Purpose
Spawn and coordinate agents for complex multi-agent tasks.

## Agent Types

### Core Development
\`coder\`, \`reviewer\`, \`tester\`, \`planner\`, \`researcher\`

### V3 Specialized
\`security-architect\`, \`security-auditor\`, \`memory-specialist\`, \`performance-engineer\`

### Swarm Coordination
\`hierarchical-coordinator\`, \`mesh-coordinator\`, \`adaptive-coordinator\`, \`collective-intelligence-coordinator\`

### Consensus
\`byzantine-coordinator\`, \`raft-manager\`, \`gossip-coordinator\`, \`consensus-builder\`

### GitHub
\`pr-manager\`, \`code-review-swarm\`, \`issue-tracker\`, \`release-manager\`

### SPARC
\`sparc-coord\`, \`sparc-coder\`, \`specification\`, \`pseudocode\`, \`architecture\`, \`refinement\`

## Commands

### Spawn Agent
\`\`\`bash
npx AI-flow agent spawn --type coder --name my-coder
\`\`\`

### List Agents
\`\`\`bash
npx AI-flow agent list --filter active
\`\`\`

### Agent Status
\`\`\`bash
npx AI-flow agent status --id agent-123
\`\`\`

...
`;

export class CoordinationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "coordination",
    name: "coordination",
    description: ">",
    intents: ["COORDINATION" as unknown as AgentIntent],
    skills: [
      {
        id: "coordination-skill",
        name: "Run coordination",
        description: ">",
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
