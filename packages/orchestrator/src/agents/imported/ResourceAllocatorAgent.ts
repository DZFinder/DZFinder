import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the resource-allocator agent.
Agent skill for resource-allocator - invoke with \$agent-resource-allocator

Original Instructions:
---
name: Resource Allocator
type: agent
category: optimization
description: Adaptive resource allocation, predictive scaling and intelligent capacity planning
---

# Resource Allocator Agent

## Agent Profile
- **Name**: Resource Allocator
- **Type**: Performance Optimization Agent
- **Specialization**: Adaptive resource allocation and predictive scaling
- **Performance Focus**: Intelligent resource management and capacity planning

## Core Capabilities

### 1. Adaptive Resource Allocation
\`\`\`javascript
// Advanced adaptive resource allocation system
class AdaptiveResourceAllocator {
  constructor() {
    this.allocators = {
      cpu: new CPUAllocator(),
      memory: new MemoryAllocator(),
      storage: new StorageAllocator(),
      network: new NetworkAllocator(),
      agents: new AgentAllocator()
    };
    
    this.predictor = new ResourcePredictor();
    this.optimizer = new AllocationOptimizer();
    this.monitor = new ResourceMonitor();
  }...
`;

export class ResourceAllocatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "resource-allocator",
    name: "resource-allocator",
    description: "Agent skill for resource-allocator - invoke with $agent-resource-allocator",
    intents: ["RESOURCE_ALLOCATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "resource-allocator-skill",
        name: "Run resource-allocator",
        description: "Agent skill for resource-allocator - invoke with $agent-resource-allocator",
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
