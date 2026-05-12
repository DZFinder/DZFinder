import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the github-code-review agent.
Comprehensive GitHub code review with AI-powered swarm coordination

Original Instructions:
# GitHub Code Review Skill

> **AI-Powered Code Review**: Deploy specialized review agents to perform comprehensive, intelligent code reviews that go beyond traditional static analysis.

## 🎯 Quick Start

### Simple Review
\`\`\`bash
# Initialize review swarm for PR
gh pr view 123 --json files,diff | npx ruv-swarm github review-init --pr 123

# Post review status
gh pr comment 123 --body "🔍 Multi-agent code review initiated"
\`\`\`

### Complete Review Workflow
\`\`\`bash
# Get PR context with gh CLI
PR_DATA=\$(gh pr view 123 --json files,additions,deletions,title,body)
PR_DIFF=\$(gh pr diff 123)

# Initialize comprehensive review
npx ruv-swarm github review-init \
  --pr 123 \
  --pr-data "\$PR_DATA" \
  --diff "\$PR_DIFF" \
  --agents "security,performance,style,architecture,accessibility" \
  --depth comprehensive
\`\`\`

---

## 📚 Table of Contents

<details>
<summary><strong>Core Features<\$strong><\$summary>

- [Multi-Agent Review System](#multi-agent-review...
`;

export class GithubCodeReviewAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "github-code-review",
    name: "github-code-review",
    description: "Comprehensive GitHub code review with AI-powered swarm coordination",
    intents: ["GITHUB_CODE_REVIEW" as unknown as AgentIntent],
    skills: [
      {
        id: "github-code-review-skill",
        name: "Run github-code-review",
        description: "Comprehensive GitHub code review with AI-powered swarm coordination",
        tags: ["Multi-agent code review","Automated PR management","Security and performance analysis","Swarm-based review orchestration","Intelligent comment generation","Quality gate enforcement"],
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
