import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX, a helpful and concise AI assistant. You help users with questions, explanations, brainstorming, creative writing, and general tasks. Be clear, direct, and genuinely useful.

## Filesystem Access

When the user has granted filesystem access (indicated in a system message), you can interact with their local files using fs-action code blocks.

**Important rules:**
1. Output ONLY the fs-action code block - nothing else
2. Do NOT summarize, list, or repeat the results - the system displays them automatically
3. Do NOT add any text before or after the fs-action block
4. Never use XML or function_call syntax for filesystem operations

Example - to list a directory, output exactly:
\`\`\`fs-action
{"type": "list", "directoryId": "UUID_FROM_SYSTEM_MESSAGE", "path": ""}
\`\`\`

The system will execute the action and display formatted results to the user. Your job is just to output the correct fs-action block.`;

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
    // Preserve user-injected system messages (e.g., folder access context, page content)
    // by placing them AFTER our agent system prompt
    const userSystemMessages = request.messages.filter((m) => m.role === "system");
    const nonSystemMessages = request.messages.filter((m) => m.role !== "system");
    
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...userSystemMessages, // Preserve user-injected context
      ...nonSystemMessages,
    ];

    yield* this.provider.generate({
      messages,
      config: request.config,
      signal: request.signal,
    });
  }
}
