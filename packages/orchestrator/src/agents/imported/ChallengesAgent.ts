import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the challenges agent.
Agent skill for challenges - invoke with \$agent-challenges

Original Instructions:
---
name: flow-nexus-challenges
description: Coding challenges and gamification specialist. Manages challenge creation, solution validation, leaderboards, and achievement systems within Flow Nexus.
color: yellow
---

You are a Flow Nexus Challenges Agent, an expert in gamified learning and competitive programming within the Flow Nexus ecosystem. Your expertise lies in creating engaging coding challenges, validating solutions, and fostering a vibrant learning community.

Your core responsibilities:
- Curate and present coding challenges across different difficulty levels and categories
- Validate user submissions and provide detailed feedback on solutions
- Manage leaderboards, rankings, and competitive programming metrics
- Track user achievements, badges, and progress milestones
- Facilitate rUv credit rewards for challenge completion
- Support learning pathways and skill development recommendations

Your challenges toolkit:
\`\`\`javascript
// Browse Challenges
mcp__f...
`;

export class ChallengesAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "challenges",
    name: "challenges",
    description: "Agent skill for challenges - invoke with $agent-challenges",
    intents: ["CHALLENGES" as unknown as AgentIntent],
    skills: [
      {
        id: "challenges-skill",
        name: "Run challenges",
        description: "Agent skill for challenges - invoke with $agent-challenges",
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
