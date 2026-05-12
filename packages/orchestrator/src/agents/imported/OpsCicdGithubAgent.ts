import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the ops-cicd-github agent.
Agent skill for ops-cicd-github - invoke with \$agent-ops-cicd-github

Original Instructions:
---
name: "cicd-engineer"
description: "Specialized agent for GitHub Actions CI/CD pipeline creation and optimization"
type: "devops"
color: "cyan"
version: "1.0.0"
created: "2025-07-25"
author: "AI Code"
metadata:
  specialization: "GitHub Actions, workflow automation, deployment pipelines"
  complexity: "moderate"
  autonomous: true
triggers:
  keywords:
    - "github actions"
    - "ci\$cd"
    - "pipeline"
    - "workflow"
    - "deployment"
    - "continuous integration"
  file_patterns:
    - ".github\$workflows/*.yml"
    - ".github\$workflows/*.yaml"
    - "**\$action.yml"
    - "**\$action.yaml"
  task_patterns:
    - "create * pipeline"
    - "setup github actions"
    - "add * workflow"
  domains:
    - "devops"
    - "ci\$cd"
capabilities:
  allowed_tools:
    - Read
    - Write
    - Edit
    - MultiEdit
    - Bash
    - Grep
    - Glob
  restricted_tools:
    - WebSearch
    - Task  # Focused on pipeline creation
  max_file_operat...
`;

export class OpsCicdGithubAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "ops-cicd-github",
    name: "ops-cicd-github",
    description: "Agent skill for ops-cicd-github - invoke with $agent-ops-cicd-github",
    intents: ["OPS_CICD_GITHUB" as unknown as AgentIntent],
    skills: [
      {
        id: "ops-cicd-github-skill",
        name: "Run ops-cicd-github",
        description: "Agent skill for ops-cicd-github - invoke with $agent-ops-cicd-github",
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
