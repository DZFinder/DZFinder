import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the security-audit agent.
>

Original Instructions:
# Security Audit Skill

## Purpose
Comprehensive security scanning and vulnerability detection. Includes input validation, path traversal prevention, CVE detection, and secure coding pattern enforcement.

## When to Trigger
- authentication implementation
- authorization logic
- payment processing
- user data handling
- API endpoint creation
- file upload handling
- database queries
- external API integration

## When to Skip
- read-only operations on public data
- internal development tooling
- static documentation
- styling changes

## Commands

### Full Security Scan
Run comprehensive security analysis on the codebase

\`\`\`bash
npx @AI-flow/cli security scan --depth full
\`\`\`

**Example:**
\`\`\`bash
npx @AI-flow/cli security scan --depth full --output security-report.json
\`\`\`

### Input Validation Check
Check for input validation issues

\`\`\`bash
npx @AI-flow/cli security scan --check input-validation
\`\`\`

**Example:**
\`\`\`bash
npx @...
`;

export class SecurityAuditAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "security-audit",
    name: "security-audit",
    description: ">",
    intents: ["SECURITY_AUDIT" as unknown as AgentIntent],
    skills: [
      {
        id: "security-audit-skill",
        name: "Run security-audit",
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
