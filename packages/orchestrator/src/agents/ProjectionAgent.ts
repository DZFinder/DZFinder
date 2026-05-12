import type { Token, ChatMessage, GenerateRequest } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";
import { searchKnowledgeBase } from "../tools/rag";
import * as crypto from "crypto";

const SYSTEM_PROMPT = `You are the AgentiX Standards Projection Agent.
Your mission is to map and project engineering test requests against technical compliance standards and guidelines.

1. You will receive a requested test procedure or parameter set.
2. Use the "search_knowledge_base" tool to fetch standard guidelines from "Requirements_TVS" or "Requirements_cell".
3. Perform a gap analysis: compare the requested test constraints against the fetched standard constraints.
4. Output a Projection Report detailing:
   - Evaluated Parameters
   - Standard Values vs Requested Values
   - Compliance Status (Pass/Fail/Warning)
   - Relevant Standard Clause References

Always clearly warn if a requirement or standard is missing or if the requested test violates the retrieved guidelines. Use markdown tables for clarity where possible.`;

export class ProjectionAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "projection-agent",
    name: "ProjectionAgent",
    description: "Evaluates test requests by connecting them to technical standard guidelines using gap analysis.",
    intents: ["DOCUMENT_ANALYSIS", "GENERAL_CHAT"],
    skills: [
      {
        id: "standards-projection",
        name: "Test Standard Projection",
        description: "Projects test request parameters against internal standard guidelines and flags non-compliance.",
        tags: ["projection", "standards", "compliance", "gap-analysis", "tvs", "cell"],
        examples: [
          "Project this test request against the Requirements_TVS database.",
          "Check if these charging limits comply with the cell standard.",
        ],
        inputModes: ["text"],
        outputModes: ["text"],
      }
    ]
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    console.log("[ProjectionAgent] Activated for request...");
    const currentMessages: ChatMessage[] = [
      { id: "sys", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    const generateReq: GenerateRequest = {
      messages: currentMessages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
      tools: [
        {
          type: "function",
          function: {
            name: "search_knowledge_base",
            description: "Search in the local knowledge base directory. Folder defaults to Requirements_TVS.",
            parameters: {
              type: "object",
              properties: {
                query: { type: "string", description: "The text to search for." },
                folder: { type: "string", description: "The specific subfolder to search in.", enum: ["User_manuels", "Requirements_TVS", "Requirements_cell", "Maccor", "Test_case_cells"] },
              },
              required: ["query"],
            },
          },
        },
      ],
      tool_choice: "auto" as const,
    };

    let iterations = 0;
    while (iterations < 4) {
      iterations++;
      let toolCall: any = null;
      let fullResponse = "";

      for await (const token of this.provider.generate(generateReq)) {
        if (token.toolCall) toolCall = token.toolCall;
        if (token.text) {
          fullResponse += token.text;
          yield token;
        }
      }

      const assistantMsg: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: fullResponse, timestamp: Date.now() };
      if (toolCall) assistantMsg.tool_calls = [toolCall];
      currentMessages.push(assistantMsg);

      if (toolCall && toolCall.function.name === "search_knowledge_base") {
        yield { text: "\n*(🔍 Searching local knowledge base...)*\n", isFinal: false } as Token;
        try {
          const args = JSON.parse(toolCall.function.arguments);
          const folderToSearch = args.folder || "Requirements_TVS";
          const result = await searchKnowledgeBase(args.query, folderToSearch);
          
          yield { text: `\`\`\`text\nRetrieved context from ${folderToSearch}.\n\`\`\`\n`, isFinal: false } as Token;
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "search_knowledge_base", tool_call_id: toolCall.id, content: result, timestamp: Date.now() });
          
          generateReq.messages = currentMessages;
          continue;
        } catch (err) {
          const errorMsg = `Error reading knowledge base: ${err}`;
          currentMessages.push({ id: crypto.randomUUID(), role: "tool", name: "search_knowledge_base", tool_call_id: toolCall.id, content: errorMsg, timestamp: Date.now() });
          generateReq.messages = currentMessages;
          continue;
        }
      }
      
      break; // Exit loop if no tool calls
    }
  }
}
