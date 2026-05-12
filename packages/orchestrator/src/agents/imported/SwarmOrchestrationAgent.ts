import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the swarm-orchestration agent.
>

Original Instructions:
# Swarm Orchestration Skill

## Purpose
Multi-agent swarm coordination for complex tasks. Uses hierarchical topology with specialized agents to break down and execute complex work across multiple files and modules.

## When to Trigger
- 3+ files need changes
- new feature implementation
- cross-module refactoring
- API changes with tests
- security-related changes
- performance optimization across codebase
- database schema changes

## When to Skip
- single file edits
- simple bug fixes (1-2 lines)
- documentation updates
- configuration changes
- quick exploration

## Commands

### Initialize Swarm
Start a new swarm with hierarchical topology (anti-drift)

\`\`\`bash
npx @AI-flow/cli swarm init --topology hierarchical --max-agents 8 --strategy specialized
\`\`\`

**Example:**
\`\`\`bash
npx @AI-flow/cli swarm init --topology hierarchical --max-agents 6 --strategy specialized
\`\`\`

### Route Task
Route a task to the appropriate agents based on task typ...
`;

export class SwarmOrchestrationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "swarm-orchestration",
    name: "swarm-orchestration",
    description: ">",
    intents: ["SWARM_ORCHESTRATION" as unknown as AgentIntent],
    skills: [
      {
        id: "swarm-orchestration-skill",
        name: "Run swarm-orchestration",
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
