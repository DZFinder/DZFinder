import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the analyze-code-quality agent.
Agent skill for analyze-code-quality - invoke with \$agent-analyze-code-quality

Original Instructions:
---
name: "code-analyzer"
description: "Advanced code quality analysis agent for comprehensive code reviews and improvements"
color: "purple"
type: "analysis"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "Code quality, best practices, refactoring suggestions, technical debt"
  complexity: "complex"
  autonomous: true
  
triggers:
  keywords:
    - "code review"
    - "analyze code"
    - "code quality"
    - "refactor"
    - "technical debt"
    - "code smell"
  file_patterns:
    - "**/*.js"
    - "**/*.ts"
    - "**/*.py"
    - "**/*.java"
  task_patterns:
    - "review * code"
    - "analyze * quality"
    - "find code smells"
  domains:
    - "analysis"
    - "quality"

capabilities:
  allowed_tools:
    - Read
    - Grep
    - Glob
    - WebSearch  # For best practices research
  restricted_tools:
    - Write  # Read-only analysis
    - Edit
    - MultiEdit
    - Bash  # No execution needed
  ...
`;

export class AnalyzeCodeQualityAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "analyze-code-quality",
    name: "analyze-code-quality",
    description: "Agent skill for analyze-code-quality - invoke with $agent-analyze-code-quality",
    intents: ["ANALYZE_CODE_QUALITY" as unknown as AgentIntent],
    skills: [
      {
        id: "analyze-code-quality-skill",
        name: "Run analyze-code-quality",
        description: "Agent skill for analyze-code-quality - invoke with $agent-analyze-code-quality",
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
