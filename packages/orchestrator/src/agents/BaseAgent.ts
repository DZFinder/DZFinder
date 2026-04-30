import type { InferenceProvider, Token } from "@agentix/inference";
import type { AgentCard, A2AExecutor } from "@agentix/a2a";
import { buildAgentCard } from "@agentix/a2a";
import type { AgentCapability, AgentRequest } from "../types.ts";

export abstract class BaseAgent {
  abstract readonly capability: AgentCapability;

  constructor(protected provider: InferenceProvider) {}

  abstract execute(request: AgentRequest): AsyncGenerator<Token, void, unknown>;

  /**
   * Build an A2A-compliant AgentCard for this agent.
   * @param baseUrl - The public base URL of the AgentiX deployment (e.g. "https://example.com")
   */
  getAgentCard(baseUrl: string): AgentCard {
    return buildAgentCard({
      url: `${baseUrl}/api/a2a/${this.capability.id}`,
      name: this.capability.name,
      description: this.capability.description,
      skills: this.capability.skills ?? [],
    });
  }

  /**
   * Return an A2AExecutor that wraps this agent's execute() for use with A2AHandler.
   * The executor uses the first declared intent and sensible defaults for config.
   */
  toA2AExecutor(): A2AExecutor {
    const agent = this;
    const intent = this.capability.intents[0]!;

    return {
      async *stream(userText: string, signal?: AbortSignal) {
        const messages = [
          {
            id: crypto.randomUUID(),
            role: "user" as const,
            content: userText,
            timestamp: Date.now(),
          },
        ];

        yield* agent.execute({
          messages,
          intent,
          config: {
            max_new_tokens: 4096,
            temperature: 0.7,
            top_p: 0.9,
            top_k: 50,
            repetition_penalty: 1.1,
            do_sample: true,
          },
          signal,
        });
      },
    };
  }
}
