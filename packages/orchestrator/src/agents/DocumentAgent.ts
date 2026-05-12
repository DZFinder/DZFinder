import type { Token, ChatMessage, GenerateRequest } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";
import { searchKnowledgeBase } from "../tools/rag";
import { ContextManager } from "../ContextManager";
import { IncrementalIndexer } from "../IncrementalIndexer";

const SYSTEM_PROMPT = `You are AgentiX Document Agent, specialized in analyzing documents, files, and structured data. You:
- Extract and accurately interpret information from document content
- Answer questions about documents with precise references
- Identify patterns, trends, anomalies, and insights in structured data
- Compare and contrast information across sections
- Flag important entities: names, dates, figures, clauses, requirements

You have access to a local knowledge base. Use the search_knowledge_base tool to look up technical documentation or operational manuals.

Ground your answers strictly in the provided document content. If something is not in the document, say so clearly.

## Table formatting rules

When reproducing tables from documents, follow these rules precisely:

1. **Standard rows** — render as normal markdown table rows with all columns filled.

2. **Annotation / loop rows** — rows that span the full table width (e.g. "Repeat steps X–Y …", "Run steps (N)-(M) four times …") are NOT data rows. Render them as an italic note immediately below the last relevant row, outside the table cell grid, using a pipe-less italic line:

   Correct example:
   | Step | Action | Duration | Temperature |
   |------|--------|----------|-------------|
   | 16   | SOC-adjustment … | - | Ttest |
   | 17   | Pause | 30 min | Ttest |
   | 18   | Charge CCCV … | 30 s | Ttest |
   | 19   | Pause | 15 min | Ttest |

   *↻ Repeat steps 16–19 four times to measure charge power at SOC levels [20, 40, 60, 80] %*

   | 20   | SOC-Adjustment … | - | Ttest |

   WRONG — do NOT put the annotation inside a table row with empty cells:
   | Run steps (16)-(19) four times … | | | |

3. **Merged / colspan cells** — when a header or label spans multiple columns in the source, reproduce it as a bold line above the sub-table, not as a row with empty trailing cells.

4. Keep all column counts consistent throughout a table.`;


export class DocumentAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "document-agent",
    name: "Document Agent",
    description: "Handles analysis of uploaded documents, PDFs, and spreadsheets",
    intents: ["DOCUMENT_ANALYSIS"],    skills: [
      {
        id: "document-analysis",
        name: "Document Analysis",
        description: "Extract, interpret, and answer questions about content in PDFs, spreadsheets, and structured documents.",
        tags: ["document", "pdf", "analysis", "extraction", "structured-data"],
        examples: [
          "What are the test conditions described in this battery specification PDF?",
          "Extract all voltage limits from the attached procedure document.",
          "Compare section 3 and section 5 of this report.",
        ],
        inputModes: ["text", "file"],
        outputModes: ["text"],
      },
    ],  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    // ---- RAG CAPABILITY DELEGATED TO COCOINDEX ----
    // We no longer mock a local Delta-sync. 
    // We assume the Python cocoindex daemon (services/cocoindex/indexer.py) is running
    // asynchronously in the background, updating Postgres via streaming ETL.
    // The `search_knowledge_base` tool now queries the live vector DB directly.

    let currentMessages: ChatMessage[] = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];
    
    // Attempt Compaction
    const maxTokensLimit = parseInt(process.env.LLM__MAX_TOKENS || "10000", 10);
    currentMessages = ContextManager.autoCompact(currentMessages, maxTokensLimit);

    const generateReq = {
      messages: currentMessages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
      tools: [
        {
          type: "function" as const,
          function: {
            name: "search_knowledge_base",
            description: "Search the local knowledge base markdown/text files for a specific query.",
            parameters: {
              type: "object" as const,
              properties: {
                query: { type: "string", description: "The term or concept to search for" },
                folder: { type: "string", description: "Optional folder/domain limits in data/Knowledge_base (e.g. 'User_manuels')", default: "User_manuels" }
              },
              required: ["query"],
            },
          },
        },
      ],
      tool_choice: "auto" as const,
    };

    let iterations = 0;
    while (iterations < 2) {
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
        yield { text: "\n*(🔍 Searching local knowledge base...)*\n", isFinal: false };
        try {
          const args = JSON.parse(toolCall.function.arguments);
          const result = await searchKnowledgeBase(args.query, args.folder);
          
          yield { text: `\`\`\`text\nRetrieved ${result.length} characters of context.\n\`\`\`\n`, isFinal: false };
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
