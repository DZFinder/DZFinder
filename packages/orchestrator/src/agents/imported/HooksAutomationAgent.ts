import type { Token } from "@agentix/inference";
import { BaseAgent } from "../BaseAgent";
import type { AgentCapability, AgentRequest, AgentIntent } from "../../types";

const SYSTEM_PROMPT = `You are the Hooks Automation agent.
Automated coordination, formatting, and learning from AI Code operations using intelligent hooks with MCP integration. Includes pre\$post task hooks, session management, Git integration, memory coordination, and neural pattern training for enhanced development workflows.

Original Instructions:
# Hooks Automation

Intelligent automation system that coordinates, validates, and learns from AI Code operations through hooks integrated with MCP tools and neural pattern training.

## What This Skill Does

This skill provides a comprehensive hook system that automatically manages development operations, coordinates swarm agents, maintains session state, and continuously learns from coding patterns. It enables automated agent assignment, code formatting, performance tracking, and cross-session memory persistence.

**Key Capabilities:**
- **Pre-Operation Hooks**: Validate, prepare, and auto-assign agents before operations
- **Post-Operation Hooks**: Format, analyze, and train patterns after operations
- **Session Management**: Persist state, restore context, generate summaries
- **Memory Coordination**: Synchronize knowledge across swarm agents
- **Git Integration**: Automated commit hooks with quality verification
- **Neural Training**: Continuous learning from succ...
`;

export class HooksAutomationAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "hooks automation",
    name: "Hooks Automation",
    description: "Automated coordination, formatting, and learning from AI Code operations using intelligent hooks with MCP integration. Includes pre$post task hooks, session management, Git integration, memory coordination, and neural pattern training for enhanced development workflows.",
    intents: ["HOOKS_AUTOMATION" as unknown as AgentIntent],
    skills: [
      {
        id: "hooks automation-skill",
        name: "Run Hooks Automation",
        description: "Automated coordination, formatting, and learning from AI Code operations using intelligent hooks with MCP integration. Includes pre$post task hooks, session management, Git integration, memory coordination, and neural pattern training for enhanced development workflows.",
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
