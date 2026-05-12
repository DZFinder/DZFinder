import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the agentic-jujutsu agent.
Quantum-resistant, self-learning version control for AI agents with ReasoningBank intelligence and multi-agent coordination

Original Instructions:
# Agentic Jujutsu - AI Agent Version Control

> Quantum-ready, self-learning version control designed for multiple AI agents working simultaneously without conflicts.

## When to Use This Skill

Use **agentic-jujutsu** when you need:
- ✅ Multiple AI agents modifying code simultaneously
- ✅ Lock-free version control (23x faster than Git)
- ✅ Self-learning AI that improves from experience
- ✅ Quantum-resistant security for future-proof protection
- ✅ Automatic conflict resolution (87% success rate)
- ✅ Pattern recognition and intelligent suggestions
- ✅ Multi-agent coordination without blocking

## Quick Start

### Installation

\`\`\`bash
npx agentic-jujutsu
\`\`\`

### Basic Usage

\`\`\`javascript
const { JjWrapper } = require('agentic-jujutsu');

const jj = new JjWrapper();

// Basic operations
await jj.status();
await jj.newCommit('Add feature');
await jj.log(10);

// Self-learning trajectory
const id = jj.startTrajectory('Implement authentication');
awai...
`;

export class AgenticJujutsuAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "agentic-jujutsu",
    name: "agentic-jujutsu",
    description: "Quantum-resistant, self-learning version control for AI agents with ReasoningBank intelligence and multi-agent coordination",
    intents: ["AGENTIC_JUJUTSU" as unknown as AgentIntent],
    skills: [
      {
        id: "agentic-jujutsu-skill",
        name: "Run agentic-jujutsu",
        description: "Quantum-resistant, self-learning version control for AI agents with ReasoningBank intelligence and multi-agent coordination",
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
