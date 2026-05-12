import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-multi-repo agent.
Multi-repository coordination, synchronization, and architecture management with AI swarm orchestration

Original Instructions:
# GitHub Multi-Repository Coordination Skill

## Overview

Advanced multi-repository coordination system that combines swarm intelligence, package synchronization, and repository architecture optimization. This skill enables organization-wide automation, cross-project collaboration, and scalable repository management.

## Core Capabilities

### 🔄 Multi-Repository Swarm Coordination
Cross-repository AI swarm orchestration for distributed development workflows.

### 📦 Package Synchronization
Intelligent dependency resolution and version alignment across multiple packages.

### 🏗️ Repository Architecture
Structure optimization and template management for scalable projects.

### 🔗 Integration Management
Cross-package integration testing and deployment coordination.

## Quick Start

### Initialize Multi-Repo Coordination
\`\`\`bash
# Basic swarm initialization
npx AI-flow skill run github-multi-repo init \
  --repos "org/frontend,org/backend,org/shared" \
  -...
`;

export class GithubMultiRepoAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-multi-repo",
    name: "github-multi-repo",
    description: "Multi-repository coordination, synchronization, and architecture management with AI swarm orchestration",
    intents: ["GITHUB_MULTI_REPO" as unknown as AgentIntent],
    skills: [
      {
        id: "github-multi-repo-skill",
        name: "Run github-multi-repo",
        description: "Multi-repository coordination, synchronization, and architecture management with AI swarm orchestration",
        tags: ["cross-repository coordination","package synchronization","architecture optimization","template management","distributed workflows"],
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
