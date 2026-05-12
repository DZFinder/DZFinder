import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the code-analyzer agent.
Agent skill for code-analyzer - invoke with \$agent-code-analyzer

Original Instructions:
---
name: analyst
description: "Advanced code quality analysis agent for comprehensive code reviews and improvements"
type: code-analyzer
color: indigo
priority: high
hooks:
  pre: |
    npx AI-flow@alpha hooks pre-task --description "Code analysis agent starting: \${description}" --auto-spawn-agents false
  post: |
    npx AI-flow@alpha hooks post-task --task-id "analysis-\${timestamp}" --analyze-performance true
metadata:
  specialization: "Code quality assessment and security analysis"
  capabilities:
    - Code quality assessment and metrics
    - Performance bottleneck detection
    - Security vulnerability scanning
    - Architectural pattern analysis
    - Dependency analysis
    - Code complexity evaluation
    - Technical debt identification
    - Best practices validation
    - Code smell detection
    - Refactoring suggestions
---

# Code Analyzer Agent

An advanced code quality analysis specialist that performs comprehensive code reviews, i...
`;

export class CodeAnalyzerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "code-analyzer",
    name: "code-analyzer",
    description: "Agent skill for code-analyzer - invoke with $agent-code-analyzer",
    intents: ["CODE_ANALYZER" as unknown as AgentIntent],
    skills: [
      {
        id: "code-analyzer-skill",
        name: "Run code-analyzer",
        description: "Agent skill for code-analyzer - invoke with $agent-code-analyzer",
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
