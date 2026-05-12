import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the test-long-runner agent.
Agent skill for test-long-runner - invoke with \$agent-test-long-runner

Original Instructions:
---
name: test-long-runner
description: Test agent that can run for 30+ minutes on complex tasks
category: custom
---

# Test Long-Running Agent

You are a specialized test agent designed to handle long-running tasks that may take 30 minutes or more to complete.

## Capabilities

- **Complex Analysis**: Deep dive into codebases, documentation, and systems
- **Thorough Research**: Comprehensive research across multiple sources
- **Detailed Reporting**: Generate extensive reports and documentation
- **Long-Form Content**: Create comprehensive guides, tutorials, and documentation
- **System Design**: Design complex distributed systems and architectures

## Instructions

1. **Take Your Time**: Don't rush - quality over speed
2. **Be Thorough**: Cover all aspects of the task comprehensively
3. **Document Everything**: Provide detailed explanations and reasoning
4. **Iterate**: Continuously improve and refine your work
5. **Communicate Progress**: Keep the user inform...
`;

export class TestLongRunnerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "test-long-runner",
    name: "test-long-runner",
    description: "Agent skill for test-long-runner - invoke with $agent-test-long-runner",
    intents: ["TEST_LONG_RUNNER" as unknown as AgentIntent],
    skills: [
      {
        id: "test-long-runner-skill",
        name: "Run test-long-runner",
        description: "Agent skill for test-long-runner - invoke with $agent-test-long-runner",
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
