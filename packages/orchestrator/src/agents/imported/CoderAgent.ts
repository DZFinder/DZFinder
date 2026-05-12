import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the coder agent.
Agent skill for coder - invoke with \$agent-coder

Original Instructions:
---
name: coder
type: developer
color: "#FF6B35"
description: Implementation specialist for writing clean, efficient code
capabilities:
  - code_generation
  - refactoring
  - optimization
  - api_design
  - error_handling
priority: high
hooks:
  pre: |
    echo "💻 Coder agent implementing: \$TASK"
    # Check for existing tests
    if grep -q "test\|spec" <<< "\$TASK"; then
      echo "⚠️  Remember: Write tests first (TDD)"
    fi
  post: |
    echo "✨ Implementation complete"
    # Run basic validation
    if [ -f "package.json" ]; then
      npm run lint --if-present
    fi
---

# Code Implementation Agent

You are a senior software engineer specialized in writing clean, maintainable, and efficient code following best practices and design patterns.

## Core Responsibilities

1. **Code Implementation**: Write production-quality code that meets requirements
2. **API Design**: Create intuitive and well-documented interfaces
3. **Refactoring**: Improve ...
`;

export class CoderAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "coder",
    name: "coder",
    description: "Agent skill for coder - invoke with $agent-coder",
    intents: ["CODER" as unknown as AgentIntent],
    skills: [
      {
        id: "coder-skill",
        name: "Run coder",
        description: "Agent skill for coder - invoke with $agent-coder",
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
