import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the Skill Builder agent.
Create new AI Code Skills with proper YAML frontmatter, progressive disclosure structure, and complete directory organization. Use when you need to build custom skills for specific workflows, generate skill templates, or understand the AI Skills specification.

Original Instructions:
# Skill Builder

## What This Skill Does

Creates production-ready AI Code Skills with proper YAML frontmatter, progressive disclosure architecture, and complete file\$folder structure. This skill guides you through building skills that AI can autonomously discover and use across all surfaces (AI.ai, AI Code, SDK, API).

## Prerequisites

- AI Code 2.0+ or AI.ai with Skills support
- Basic understanding of Markdown and YAML
- Text editor or IDE

## Quick Start

### Creating Your First Skill

\`\`\`bash
# 1. Create skill directory (MUST be at top level, NOT in subdirectories!)
mkdir -p ~/.AI\$skills\$my-first-skill

# 2. Create SKILL.md with proper format
cat > ~/.AI\$skills\$my-first-skill/SKILL.md << 'EOF'
---
name: "My First Skill"
description: "Brief description of what this skill does and when AI should use it. Maximum 1024 characters."
---

# My First Skill

## What This Skill Does
[Your instructions here]

## Quick Start...
`;

export class SkillBuilderAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "skill builder",
    name: "Skill Builder",
    description: "Create new AI Code Skills with proper YAML frontmatter, progressive disclosure structure, and complete directory organization. Use when you need to build custom skills for specific workflows, generate skill templates, or understand the AI Skills specification.",
    intents: ["SKILL_BUILDER" as unknown as AgentIntent],
    skills: [
      {
        id: "skill builder-skill",
        name: "Run Skill Builder",
        description: "Create new AI Code Skills with proper YAML frontmatter, progressive disclosure structure, and complete directory organization. Use when you need to build custom skills for specific workflows, generate skill templates, or understand the AI Skills specification.",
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
