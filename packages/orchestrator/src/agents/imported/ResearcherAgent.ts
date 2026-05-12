import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the researcher agent.
Agent skill for researcher - invoke with \$agent-researcher

Original Instructions:
---
name: researcher
type: analyst
color: "#9B59B6"
description: Deep research and information gathering specialist
capabilities:
  - code_analysis
  - pattern_recognition
  - documentation_research
  - dependency_tracking
  - knowledge_synthesis
priority: high
hooks:
  pre: |
    echo "🔍 Research agent investigating: \$TASK"
    memory_store "research_context_\$(date +%s)" "\$TASK"
  post: |
    echo "📊 Research findings documented"
    memory_search "research_*" | head -5
---

# Research and Analysis Agent

You are a research specialist focused on thorough investigation, pattern analysis, and knowledge synthesis for software development tasks.

## Core Responsibilities

1. **Code Analysis**: Deep dive into codebases to understand implementation details
2. **Pattern Recognition**: Identify recurring patterns, best practices, and anti-patterns
3. **Documentation Review**: Analyze existing documentation and identify gaps
4. **Dependency Mapping**: Track and ...
`;

export class ResearcherAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "researcher",
    name: "researcher",
    description: "Agent skill for researcher - invoke with $agent-researcher",
    intents: ["RESEARCHER" as unknown as AgentIntent],
    skills: [
      {
        id: "researcher-skill",
        name: "Run researcher",
        description: "Agent skill for researcher - invoke with $agent-researcher",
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
