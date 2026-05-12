import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-workflow-automation agent.
Advanced GitHub Actions workflow automation with AI swarm coordination, intelligent CI/CD pipelines, and comprehensive repository management

Original Instructions:
# GitHub Workflow Automation Skill

## Overview

This skill provides comprehensive GitHub Actions automation with AI swarm coordination. It integrates intelligent CI/CD pipelines, workflow orchestration, and repository management to create self-organizing, adaptive GitHub workflows.

## Quick Start

<details>
<summary>💡 Basic Usage - Click to expand<\$summary>

### Initialize GitHub Workflow Automation
\`\`\`bash
# Start with a simple workflow
npx ruv-swarm actions generate-workflow \
  --analyze-codebase \
  --detect-languages \
  --create-optimal-pipeline
\`\`\`

### Common Commands
\`\`\`bash
# Optimize existing workflow
npx ruv-swarm actions optimize \
  --workflow ".github\$workflows\$ci.yml" \
  --suggest-parallelization

# Analyze failed runs
gh run view <run-id> --json jobs,conclusion | \
  npx ruv-swarm actions analyze-failure \
    --suggest-fixes
\`\`\`

<\$details>

## Core Capabilities

### 🤖 Swarm-Powered GitHub Modes

<details>
<summary>Availabl...
`;

export class GithubWorkflowAutomationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-workflow-automation",
    name: "github-workflow-automation",
    description: "Advanced GitHub Actions workflow automation with AI swarm coordination, intelligent CI/CD pipelines, and comprehensive repository management",
    intents: ["GITHUB_WORKFLOW_AUTOMATION" as unknown as AgentIntent],
    skills: [
      {
        id: "github-workflow-automation-skill",
        name: "Run github-workflow-automation",
        description: "Advanced GitHub Actions workflow automation with AI swarm coordination, intelligent CI/CD pipelines, and comprehensive repository management",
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
