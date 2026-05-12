import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the V3 Deep Integration agent.
Deep agentic-flow@alpha integration implementing ADR-001. Eliminates 10,000+ duplicate lines by building AI-flow as specialized extension rather than parallel implementation.

Original Instructions:
# V3 Deep Integration

## What This Skill Does

Transforms AI-flow from parallel implementation to specialized extension of agentic-flow@alpha, eliminating massive code duplication while achieving performance improvements and feature parity.

## Quick Start

\`\`\`bash
# Initialize deep integration
Task("Integration architecture", "Design agentic-flow@alpha adapter layer", "v3-integration-architect")

# Feature integration (parallel)
Task("SONA integration", "Integrate 5 SONA learning modes", "v3-integration-architect")
Task("Flash Attention", "Implement 2.49x-7.47x speedup", "v3-integration-architect")
Task("AgentDB coordination", "Setup 150x-12,500x search", "v3-integration-architect")
\`\`\`

## Code Deduplication Strategy

### Current Overlap → Integration
\`\`\`
┌─────────────────────────────────────────┐
│  AI-flow          agentic-flow      │
├─────────────────────────────────────────┤
│ SwarmCoordinator  →   Swarm System      │ 80% overlap (eliminate)
│...
`;

export class V3DeepIntegrationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3 deep integration",
    name: "V3 Deep Integration",
    description: "Deep agentic-flow@alpha integration implementing ADR-001. Eliminates 10,000+ duplicate lines by building AI-flow as specialized extension rather than parallel implementation.",
    intents: ["V__DEEP_INTEGRATION" as unknown as AgentIntent],
    skills: [
      {
        id: "v3 deep integration-skill",
        name: "Run V3 Deep Integration",
        description: "Deep agentic-flow@alpha integration implementing ADR-001. Eliminates 10,000+ duplicate lines by building AI-flow as specialized extension rather than parallel implementation.",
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
