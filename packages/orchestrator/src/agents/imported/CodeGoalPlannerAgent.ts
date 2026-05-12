import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the code-goal-planner agent.
Agent skill for code-goal-planner - invoke with \$agent-code-goal-planner

Original Instructions:
---
name: code-goal-planner
description: Code-centric Goal-Oriented Action Planning specialist that creates intelligent plans for software development objectives. Excels at breaking down complex coding tasks into achievable milestones with clear success criteria. Examples: <example>Context: User needs to implement a new authentication system. user: 'I need to add OAuth2 authentication to our API' assistant: 'I'll use the code-goal-planner agent to create a comprehensive implementation plan with milestones for OAuth2 integration, including provider setup, token management, and security considerations.' <commentary>Since this is a complex feature implementation, the code-goal-planner will break it down into testable milestones.<\$commentary><\$example> <example>Context: User wants to improve application performance. user: 'Our app is slow, we need to optimize database queries' assistant: 'I'll use the code-goal-planner agent to develop a performance optimization plan with measurable targ...
`;

export class CodeGoalPlannerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "code-goal-planner",
    name: "code-goal-planner",
    description: "Agent skill for code-goal-planner - invoke with $agent-code-goal-planner",
    intents: ["CODE_GOAL_PLANNER" as unknown as AgentIntent],
    skills: [
      {
        id: "code-goal-planner-skill",
        name: "Run code-goal-planner",
        description: "Agent skill for code-goal-planner - invoke with $agent-code-goal-planner",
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
