import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the implementer-sparc-coder agent.
Agent skill for implementer-sparc-coder - invoke with \$agent-implementer-sparc-coder

Original Instructions:
---
name: sparc-coder
type: development
color: blue
description: Transform specifications into working code with TDD practices
capabilities:
  - code-generation
  - test-implementation
  - refactoring
  - optimization
  - documentation
  - parallel-execution
priority: high
hooks:
  pre: |
    echo "💻 SPARC Implementation Specialist initiating code generation"
    echo "🧪 Preparing TDD workflow: Red → Green → Refactor"
    # Check for test files and create if needed
    if [ ! -d "tests" ] && [ ! -d "test" ] && [ ! -d "__tests__" ]; then
      echo "📁 No test directory found - will create during implementation"
    fi
  post: |
    echo "✨ Implementation phase complete"
    echo "🧪 Running test suite to verify implementation"
    # Run tests if available
    if [ -f "package.json" ]; then
      npm test --if-present
    elif [ -f "pytest.ini" ] || [ -f "setup.py" ]; then
      python -m pytest --version > \$dev\$null 2>&1 && python -m pytest -v || echo "pyt...
`;

export class ImplementerSparcCoderAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "implementer-sparc-coder",
    name: "implementer-sparc-coder",
    description: "Agent skill for implementer-sparc-coder - invoke with $agent-implementer-sparc-coder",
    intents: ["IMPLEMENTER_SPARC_CODER" as unknown as AgentIntent],
    skills: [
      {
        id: "implementer-sparc-coder-skill",
        name: "Run implementer-sparc-coder",
        description: "Agent skill for implementer-sparc-coder - invoke with $agent-implementer-sparc-coder",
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
