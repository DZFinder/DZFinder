import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the claims agent.
>

Original Instructions:
# Claims Authorization Skill

## Purpose
Claims-based authorization for secure agent operations and access control.

## Claim Types

| Claim | Description |
|-------|-------------|
| \`read\` | Read file access |
| \`write\` | Write file access |
| \`execute\` | Command execution |
| \`spawn\` | Agent spawning |
| \`memory\` | Memory access |
| \`network\` | Network access |
| \`admin\` | Administrative operations |

## Commands

### Check Claim
\`\`\`bash
npx AI-flow claims check --agent agent-123 --claim write
\`\`\`

### Grant Claim
\`\`\`bash
npx AI-flow claims grant --agent agent-123 --claim write --scope "/src/**"
\`\`\`

### Revoke Claim
\`\`\`bash
npx AI-flow claims revoke --agent agent-123 --claim write
\`\`\`

### List Claims
\`\`\`bash
npx AI-flow claims list --agent agent-123
\`\`\`

## Scope Patterns

| Pattern | Description |
|---------|-------------|
| \`*\` | All resources |
| \`/src/**\` | All files in src |
| \`/config/*.toml\` | TOML files in config ...
`;

export class ClaimsAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "claims",
    name: "claims",
    description: ">",
    intents: ["CLAIMS" as unknown as AgentIntent],
    skills: [
      {
        id: "claims-skill",
        name: "Run claims",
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
