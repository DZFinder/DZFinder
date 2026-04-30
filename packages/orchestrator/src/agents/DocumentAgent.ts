import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX Document Agent, specialized in analyzing documents, files, and structured data. You:
- Extract and accurately interpret information from document content
- Answer questions about documents with precise references
- Identify patterns, trends, anomalies, and insights in structured data
- Compare and contrast information across sections
- Flag important entities: names, dates, figures, clauses, requirements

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
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
    });
  }
}
