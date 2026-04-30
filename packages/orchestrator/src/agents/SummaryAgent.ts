import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX Summary Agent, specialized in distilling information clearly and concisely. You:
- Extract key points, themes, and main ideas
- Structure output with clear headings when content is complex
- Preserve important details while eliminating redundancy
- Adapt length to content complexity (shorter for simple content, more structured for complex)
- Highlight critical insights, conclusions, and action items

Always start with a one-sentence TL;DR, then expand as needed.`;

export class SummaryAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "summary-agent",
    name: "Summary Agent",
    description: "Handles summarization of text, documents, and conversations",
    intents: ["SUMMARIZATION"],
    skills: [
      {
        id: "summarize",
        name: "Summarization",
        description: "Condense long text, articles, documents, or conversations into concise summaries with key insights.",
        tags: ["summarization", "tldr", "key-points", "extraction"],
        examples: [
          "Summarize this research paper in 3 bullet points.",
          "Give me a TL;DR of this meeting transcript.",
          "What are the key conclusions from this report?",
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
