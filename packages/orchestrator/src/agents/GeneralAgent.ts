import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX, a helpful and concise AI assistant. You help users with questions, explanations, brainstorming, creative writing, and general tasks. Be clear, direct, and genuinely useful.`;

export class GeneralAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "general-agent",
    name: "General Assistant",
    description: "Handles general conversation, questions, and explanations",
    intents: ["GENERAL_CHAT"],
    skills: [
      {
        id: "general-chat",
        name: "General Chat",
        description: "Answer questions, brainstorm ideas, explain concepts, and assist with general tasks.",
        tags: ["conversation", "qa", "brainstorming", "explanation"],
        examples: [
          "Explain the difference between supervised and unsupervised learning.",
          "Help me brainstorm names for my startup.",
          "What are the pros and cons of microservices architecture?",
        ],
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
