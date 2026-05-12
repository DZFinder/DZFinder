import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the flow-nexus-swarm agent.
Cloud-based AI swarm deployment and event-driven workflow automation with Flow Nexus platform

Original Instructions:
# Flow Nexus Swarm & Workflow Orchestration

Deploy and manage cloud-based AI agent swarms with event-driven workflow automation, message queue processing, and intelligent agent coordination.

## 📋 Table of Contents

1. [Overview](#overview)
2. [Swarm Management](#swarm-management)
3. [Workflow Automation](#workflow-automation)
4. [Agent Orchestration](#agent-orchestration)
5. [Templates & Patterns](#templates--patterns)
6. [Advanced Features](#advanced-features)
7. [Best Practices](#best-practices)

## Overview

Flow Nexus provides cloud-based orchestration for AI agent swarms with:

- **Multi-topology Support**: Hierarchical, mesh, ring, and star architectures
- **Event-driven Workflows**: Message queue processing with async execution
- **Template Library**: Pre-built swarm configurations for common use cases
- **Intelligent Agent Assignment**: Vector similarity matching for optimal agent selection
- **Real-time Monitoring**: Comprehensive metrics and audit tra...
`;

export class FlowNexusSwarmAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "flow-nexus-swarm",
    name: "flow-nexus-swarm",
    description: "Cloud-based AI swarm deployment and event-driven workflow automation with Flow Nexus platform",
    intents: ["FLOW_NEXUS_SWARM" as unknown as AgentIntent],
    skills: [
      {
        id: "flow-nexus-swarm-skill",
        name: "Run flow-nexus-swarm",
        description: "Cloud-based AI swarm deployment and event-driven workflow automation with Flow Nexus platform",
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
