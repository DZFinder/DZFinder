import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the hive-mind agent.
>

Original Instructions:
# Hive-Mind Skill

## Purpose
Byzantine fault-tolerant consensus and distributed swarm coordination.

## When to Trigger
- Multi-agent distributed tasks
- Fault-tolerant operations needed
- Collective decision making
- Complex coordination patterns

## Topologies

| Topology | Description | Use Case |
|----------|-------------|----------|
| \`hierarchical\` | Queen controls workers | Default, anti-drift |
| \`mesh\` | Fully connected peers | Research, exploration |
| \`hierarchical-mesh\` | Hybrid | Recommended for complex |
| \`adaptive\` | Dynamic based on load | Auto-scaling |

## Consensus Strategies

| Strategy | Tolerance | Use Case |
|----------|-----------|----------|
| \`byzantine\` | f < n/3 faulty | Untrusted environment |
| \`raft\` | f < n/2 faulty | Leader-based, consistent |
| \`gossip\` | Eventual | Large scale, availability |
| \`crdt\` | Conflict-free | Concurrent updates |
| \`quorum\` | Configurable | Tunable consistency |

## Commands

### Initialize ...
`;

export class HiveMindAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "hive-mind",
    name: "hive-mind",
    description: ">",
    intents: ["HIVE_MIND" as unknown as AgentIntent],
    skills: [
      {
        id: "hive-mind-skill",
        name: "Run hive-mind",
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
