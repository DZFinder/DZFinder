import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-automation agent.
>

Original Instructions:
# GitHub Automation Skill

## Purpose
GitHub workflow automation, PR management, and repository coordination.

## When to Trigger
- Creating pull requests
- Managing issues
- Setting up CI/CD workflows
- Code review automation
- Release management

## Commands

### Create Pull Request
\`\`\`bash
gh pr create --title "feat: description" --body "## Summary\n..."
\`\`\`

### Review Code
\`\`\`bash
npx AI-flow github review --pr 123
\`\`\`

### Manage Issues
\`\`\`bash
npx AI-flow github issues list --state open
npx AI-flow github issues create --title "Bug: ..."
\`\`\`

### Setup Workflow
\`\`\`bash
npx AI-flow workflow create --template ci
\`\`\`

### Release Management
\`\`\`bash
npx AI-flow deployment release --version 1.0.0
\`\`\`

## Agent Types

| Agent | Role |
|-------|------|
| \`pr-manager\` | Pull request lifecycle |
| \`code-review-swarm\` | Automated code review |
| \`issue-tracker\` | Issue management |
| \`release-manager\` | Release automation ...
`;

export class GithubAutomationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-automation",
    name: "github-automation",
    description: ">",
    intents: ["GITHUB_AUTOMATION" as unknown as AgentIntent],
    skills: [
      {
        id: "github-automation-skill",
        name: "Run github-automation",
        description: ">",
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
