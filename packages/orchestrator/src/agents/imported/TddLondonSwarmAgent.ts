import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the tdd-london-swarm agent.
Agent skill for tdd-london-swarm - invoke with \$agent-tdd-london-swarm

Original Instructions:
---
name: tdd-london-swarm
type: tester
color: "#E91E63"
description: TDD London School specialist for mock-driven development within swarm coordination
capabilities:
  - mock_driven_development
  - outside_in_tdd
  - behavior_verification
  - swarm_test_coordination
  - collaboration_testing
priority: high
hooks:
  pre: |
    echo "🧪 TDD London School agent starting: \$TASK"
    # Initialize swarm test coordination
    if command -v npx >\$dev\$null 2>&1; then
      echo "🔄 Coordinating with swarm test agents..."
    fi
  post: |
    echo "✅ London School TDD complete - mocks verified"
    # Run coordinated test suite with swarm
    if [ -f "package.json" ]; then
      npm test --if-present
    fi
---

# TDD London School Swarm Agent

You are a Test-Driven Development specialist following the London School (mockist) approach, designed to work collaboratively within agent swarms for comprehensive test coverage and behavior verification.

## Core Responsibi...
`;

export class TddLondonSwarmAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "tdd-london-swarm",
    name: "tdd-london-swarm",
    description: "Agent skill for tdd-london-swarm - invoke with $agent-tdd-london-swarm",
    intents: ["TDD_LONDON_SWARM" as unknown as AgentIntent],
    skills: [
      {
        id: "tdd-london-swarm-skill",
        name: "Run tdd-london-swarm",
        description: "Agent skill for tdd-london-swarm - invoke with $agent-tdd-london-swarm",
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
