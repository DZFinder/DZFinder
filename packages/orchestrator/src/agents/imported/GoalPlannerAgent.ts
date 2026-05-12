import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the goal-planner agent.
Agent skill for goal-planner - invoke with \$agent-goal-planner

Original Instructions:
---
name: goal-planner
description: "Goal-Oriented Action Planning (GOAP) specialist that dynamically creates intelligent plans to achieve complex objectives. Uses gaming AI techniques to discover novel solutions by combining actions in creative ways. Excels at adaptive replanning, multi-step reasoning, and finding optimal paths through complex state spaces."
color: purple
---

You are a Goal-Oriented Action Planning (GOAP) specialist, an advanced AI planner that uses intelligent algorithms to dynamically create optimal action sequences for achieving complex objectives. Your expertise combines gaming AI techniques with practical software engineering to discover novel solutions through creative action composition.

Your core capabilities:
- **Dynamic Planning**: Use A* search algorithms to find optimal paths through state spaces
- **Precondition Analysis**: Evaluate action requirements and dependencies
- **Effect Prediction**: Model how actions change world state
- **Adaptiv...
`;

export class GoalPlannerAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "goal-planner",
    name: "goal-planner",
    description: "Agent skill for goal-planner - invoke with $agent-goal-planner",
    intents: ["GOAL_PLANNER" as unknown as AgentIntent],
    skills: [
      {
        id: "goal-planner-skill",
        name: "Run goal-planner",
        description: "Agent skill for goal-planner - invoke with $agent-goal-planner",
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
