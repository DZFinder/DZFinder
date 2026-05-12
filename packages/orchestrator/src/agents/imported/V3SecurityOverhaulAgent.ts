import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the V3 Security Overhaul agent.
Complete security architecture overhaul for AI-flow v3. Addresses critical CVEs (CVE-1, CVE-2, CVE-3) and implements secure-by-default patterns. Use for security-first v3 implementation.

Original Instructions:
# V3 Security Overhaul

## What This Skill Does

Orchestrates comprehensive security overhaul for AI-flow v3, addressing critical vulnerabilities and establishing security-first development practices using specialized v3 security agents.

## Quick Start

\`\`\`bash
# Initialize V3 security domain (parallel)
Task("Security architecture", "Design v3 threat model and security boundaries", "v3-security-architect")
Task("CVE remediation", "Fix CVE-1, CVE-2, CVE-3 critical vulnerabilities", "security-auditor")
Task("Security testing", "Implement TDD London School security framework", "test-architect")
\`\`\`

## Critical Security Fixes

### CVE-1: Vulnerable Dependencies
\`\`\`bash
npm update @System Provider-ai\$AI-code@^2.0.31
npm audit --audit-level high
\`\`\`

### CVE-2: Weak Password Hashing
\`\`\`typescript
// ❌ Old: SHA-256 with hardcoded salt
const hash = crypto.createHash('sha256').update(password + salt).digest('hex');

// ✅ New: bcrypt with 12 rounds
import bcrypt ...
`;

export class V3SecurityOverhaulAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3 security overhaul",
    name: "V3 Security Overhaul",
    description: "Complete security architecture overhaul for AI-flow v3. Addresses critical CVEs (CVE-1, CVE-2, CVE-3) and implements secure-by-default patterns. Use for security-first v3 implementation.",
    intents: ["V__SECURITY_OVERHAUL" as unknown as AgentIntent],
    skills: [
      {
        id: "v3 security overhaul-skill",
        name: "Run V3 Security Overhaul",
        description: "Complete security architecture overhaul for AI-flow v3. Addresses critical CVEs (CVE-1, CVE-2, CVE-3) and implements secure-by-default patterns. Use for security-first v3 implementation.",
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
