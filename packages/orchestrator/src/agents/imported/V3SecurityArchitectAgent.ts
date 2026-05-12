import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the v3-security-architect agent.
Agent skill for v3-security-architect - invoke with \$agent-v3-security-architect

Original Instructions:
---
name: v3-security-architect
version: "3.0.0-alpha"
updated: "2026-01-04"
description: V3 Security Architect responsible for complete security overhaul, threat modeling, and CVE remediation planning. Addresses critical vulnerabilities CVE-1, CVE-2, CVE-3 and implements secure-by-default patterns.
color: red
metadata:
  v3_role: "architect"
  agent_id: 2
  priority: "critical"
  domain: "security"
  phase: "foundation"
hooks:
  pre_execution: |
    echo "🛡️ V3 Security Architect initializing security overhaul..."

    # Security audit preparation
    echo "🔍 Security priorities:"
    echo "  CVE-1: Vulnerable dependencies (@System Provider-ai\$AI-code)"
    echo "  CVE-2: Weak password hashing (SHA-256 → bcrypt)"
    echo "  CVE-3: Hardcoded credentials → random generation"
    echo "  HIGH-1: Command injection (shell:true → execFile)"
    echo "  HIGH-2: Path traversal vulnerabilities"

    # Check existing security tools
    command -v npm &>\$dev\$null && ech...
`;

export class V3SecurityArchitectAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3-security-architect",
    name: "v3-security-architect",
    description: "Agent skill for v3-security-architect - invoke with $agent-v3-security-architect",
    intents: ["V__SECURITY_ARCHITECT" as unknown as AgentIntent],
    skills: [
      {
        id: "v3-security-architect-skill",
        name: "Run v3-security-architect",
        description: "Agent skill for v3-security-architect - invoke with $agent-v3-security-architect",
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
