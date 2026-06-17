import type { InferenceProvider, Token, ToolDefinition } from "@agentix/inference";
import type { AgentCard, A2AExecutor } from "@agentix/a2a";
import { buildAgentCard } from "@agentix/a2a";
import type { AgentCapability, AgentRequest } from "../types.ts";

export abstract class BaseAgent {
  abstract readonly capability: AgentCapability;

  constructor(protected provider: InferenceProvider) {}

  /**
   * Convert the request's ToolRegistry into ToolDefinitions for the LLM.
   * Subclasses can call this in execute() to enable function-calling.
   * Pass an optional filter to only expose relevant tools.
   */
  protected getToolDefinitions(
    request: AgentRequest,
    filter?: (tool: import("../tools/imported/types.ts").AgentiXTool) => boolean
  ): ToolDefinition[] {
    return request.tools?.toToolDefinitions(filter) ?? [];
  }

  /**
   * Dispatch a tool call returned by the LLM back through the registry.
   * Returns a stringified result safe to append as a tool-role message.
   */
  protected async callTool(request: AgentRequest, name: string, args: unknown): Promise<string> {
    if (!request.tools) return JSON.stringify({ error: "No tool registry available" });
    return request.tools.call(name, args);
  }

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

  /**
   * Build dynamic context for this request.
   * Override in subclasses to add agent-specific context.
   */
  buildDynamicContext(_request: AgentRequest): string {
    return "";
  }

  /**
   * Format a system reminder to inject at the end of messages.
   * @param content The reminder content
   */
  static formatSystemReminder(content: string): string {
    return `<system-reminder>\n${content}\n</system-reminder>`;
  }
}
