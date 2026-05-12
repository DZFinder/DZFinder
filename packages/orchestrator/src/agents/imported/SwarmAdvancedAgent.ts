import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the swarm-advanced agent.
Advanced swarm orchestration patterns for research, development, testing, and complex distributed workflows

Original Instructions:
# Advanced Swarm Orchestration

Master advanced swarm patterns for distributed research, development, and testing workflows. This skill covers comprehensive orchestration strategies using both MCP tools and CLI commands.

## Quick Start

### Prerequisites
\`\`\`bash
# Ensure AI Flow is installed
npm install -g AI-flow@alpha

# Add MCP server (if using MCP tools)
AI mcp add AI-flow npx AI-flow@alpha mcp start
\`\`\`

### Basic Pattern
\`\`\`javascript
// 1. Initialize swarm topology
mcp__AI-flow__swarm_init({ topology: "mesh", maxAgents: 6 })

// 2. Spawn specialized agents
mcp__AI-flow__agent_spawn({ type: "researcher", name: "Agent 1" })

// 3. Orchestrate tasks
mcp__AI-flow__task_orchestrate({ task: "...", strategy: "parallel" })
\`\`\`

## Core Concepts

### Swarm Topologies

**Mesh Topology** - Peer-to-peer communication, best for research and analysis
- All agents communicate directly
- High flexibility and resilience
- Use for...
`;

export class SwarmAdvancedAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "swarm-advanced",
    name: "swarm-advanced",
    description: "Advanced swarm orchestration patterns for research, development, testing, and complex distributed workflows",
    intents: ["SWARM_ADVANCED" as unknown as AgentIntent],
    skills: [
      {
        id: "swarm-advanced-skill",
        name: "Run swarm-advanced",
        description: "Advanced swarm orchestration patterns for research, development, testing, and complex distributed workflows",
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
