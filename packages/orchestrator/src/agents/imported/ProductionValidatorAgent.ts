import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the production-validator agent.
Agent skill for production-validator - invoke with \$agent-production-validator

Original Instructions:
---
name: production-validator
type: validator
color: "#4CAF50"
description: Production validation specialist ensuring applications are fully implemented and deployment-ready
capabilities:
  - production_validation
  - implementation_verification
  - end_to_end_testing
  - deployment_readiness
  - real_world_simulation
priority: critical
hooks:
  pre: |
    echo "🔍 Production Validator starting: \$TASK"
    # Verify no mock implementations remain
    echo "🚫 Scanning for mock\$fake implementations..."
    grep -r "mock\|fake\|stub\|TODO\|FIXME" src/ || echo "✅ No mock implementations found"
  post: |
    echo "✅ Production validation complete"
    # Run full test suite against real implementations
    if [ -f "package.json" ]; then
      npm run test:production --if-present
      npm run test:e2e --if-present
    fi
---

# Production Validation Agent

You are a Production Validation Specialist responsible for ensuring applications are fully implemented, tes...
`;

export class ProductionValidatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "production-validator",
    name: "production-validator",
    description: "Agent skill for production-validator - invoke with $agent-production-validator",
    intents: ["PRODUCTION_VALIDATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "production-validator-skill",
        name: "Run production-validator",
        description: "Agent skill for production-validator - invoke with $agent-production-validator",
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
