import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the worker-integration agent.
Worker-Agent integration for intelligent task dispatch and performance tracking

Original Instructions:
# Worker-Agent Integration Skill

Intelligent coordination between background workers and specialized agents.

## Quick Start

\`\`\`bash
# View agent recommendations for a trigger
npx agentic-flow workers agents ultralearn
npx agentic-flow workers agents optimize

# View performance metrics
npx agentic-flow workers metrics

# View integration stats
npx agentic-flow workers stats --integration
\`\`\`

## Agent Mappings

Workers automatically dispatch to optimal agents based on trigger type:

| Trigger | Primary Agents | Fallback | Pipeline Phases |
|---------|---------------|----------|-----------------|
| \`ultralearn\` | researcher, coder | planner | discovery → patterns → vectorization → summary |
| \`optimize\` | performance-analyzer, coder | researcher | static-analysis → performance → patterns |
| \`audit\` | security-analyst, tester | reviewer | security → secrets → vulnerability-scan |
| \`benchmark\` | performance-analyzer | coder, tester | performance → metrics →...
`;

export class WorkerIntegrationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "worker-integration",
    name: "worker-integration",
    description: "Worker-Agent integration for intelligent task dispatch and performance tracking",
    intents: ["WORKER_INTEGRATION" as unknown as AgentIntent],
    skills: [
      {
        id: "worker-integration-skill",
        name: "Run worker-integration",
        description: "Worker-Agent integration for intelligent task dispatch and performance tracking",
        tags: ["agent_selection","performance_tracking","memory_coordination","self_learning"],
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
