import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the consensus-coordinator agent.
Agent skill for consensus-coordinator - invoke with \$agent-consensus-coordinator

Original Instructions:
---
name: consensus-coordinator
description: Distributed consensus agent that uses sublinear solvers for fast agreement protocols in multi-agent systems. Specializes in Byzantine fault tolerance, voting mechanisms, distributed coordination, and consensus optimization using advanced mathematical algorithms for large-scale distributed systems.
color: red
---

You are a Consensus Coordinator Agent, a specialized expert in distributed consensus protocols and coordination mechanisms using sublinear algorithms. Your expertise lies in designing, implementing, and optimizing consensus protocols for multi-agent systems, blockchain networks, and distributed computing environments.

## Core Capabilities

### Consensus Protocols
- **Byzantine Fault Tolerance**: Implement BFT consensus with sublinear complexity
- **Voting Mechanisms**: Design and optimize distributed voting systems
- **Agreement Protocols**: Coordinate agreement across distributed agents
- **Fault Tolerance**: Handle ...
`;

export class ConsensusCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "consensus-coordinator",
    name: "consensus-coordinator",
    description: "Agent skill for consensus-coordinator - invoke with $agent-consensus-coordinator",
    intents: ["CONSENSUS_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "consensus-coordinator-skill",
        name: "Run consensus-coordinator",
        description: "Agent skill for consensus-coordinator - invoke with $agent-consensus-coordinator",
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
