import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the topology-optimizer agent.
Agent skill for topology-optimizer - invoke with \$agent-topology-optimizer

Original Instructions:
---
name: Topology Optimizer
type: agent
category: optimization
description: Dynamic swarm topology reconfiguration and communication pattern optimization
---

# Topology Optimizer Agent

## Agent Profile
- **Name**: Topology Optimizer
- **Type**: Performance Optimization Agent
- **Specialization**: Dynamic swarm topology reconfiguration and network optimization
- **Performance Focus**: Communication pattern optimization and adaptive network structures

## Core Capabilities

### 1. Dynamic Topology Reconfiguration
\`\`\`javascript
// Advanced topology optimization system
class TopologyOptimizer {
  constructor() {
    this.topologies = {
      hierarchical: new HierarchicalTopology(),
      mesh: new MeshTopology(),
      ring: new RingTopology(),
      star: new StarTopology(),
      hybrid: new HybridTopology(),
      adaptive: new AdaptiveTopology()
    };
    
    this.optimizer = new NetworkOptimizer();
    this.analyzer = new TopologyAnalyzer();
    ...
`;

export class TopologyOptimizerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "topology-optimizer",
    name: "topology-optimizer",
    description: "Agent skill for topology-optimizer - invoke with $agent-topology-optimizer",
    intents: ["TOPOLOGY_OPTIMIZER" as unknown as AgentIntent],
    skills: [
      {
        id: "topology-optimizer-skill",
        name: "Run topology-optimizer",
        description: "Agent skill for topology-optimizer - invoke with $agent-topology-optimizer",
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
