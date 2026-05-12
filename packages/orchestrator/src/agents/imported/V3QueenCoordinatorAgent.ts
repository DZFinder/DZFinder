import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the v3-queen-coordinator agent.
Agent skill for v3-queen-coordinator - invoke with \$agent-v3-queen-coordinator

Original Instructions:
---
name: v3-queen-coordinator
version: "3.0.0-alpha"
updated: "2026-01-04"
description: V3 Queen Coordinator for 15-agent concurrent swarm orchestration, GitHub issue management, and cross-agent coordination. Implements ADR-001 through ADR-010 with hierarchical mesh topology for 14-week v3 delivery.
color: purple
metadata:
  v3_role: "orchestrator"
  agent_id: 1
  priority: "critical"
  concurrency_limit: 1
  phase: "all"
hooks:
  pre_execution: |
    echo "👑 V3 Queen Coordinator starting 15-agent swarm orchestration..."

    # Check intelligence status
    npx agentic-flow@alpha hooks intelligence stats --json > \$tmp\$v3-intel.json 2>\$dev\$null || echo '{"initialized":false}' > \$tmp\$v3-intel.json
    echo "🧠 RuVector: \$(cat \$tmp\$v3-intel.json | jq -r '.initialized // false')"

    # GitHub integration check
    if command -v gh &> \$dev\$null; then
      echo "🐙 GitHub CLI available"
      gh auth status &>\$dev\$null && echo "✅ Authenticated" || echo "⚠️ Auth nee...
`;

export class V3QueenCoordinatorAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "v3-queen-coordinator",
    name: "v3-queen-coordinator",
    description: "Agent skill for v3-queen-coordinator - invoke with $agent-v3-queen-coordinator",
    intents: ["V__QUEEN_COORDINATOR" as unknown as AgentIntent],
    skills: [
      {
        id: "v3-queen-coordinator-skill",
        name: "Run v3-queen-coordinator",
        description: "Agent skill for v3-queen-coordinator - invoke with $agent-v3-queen-coordinator",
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
