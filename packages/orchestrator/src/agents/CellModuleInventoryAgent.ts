import type { Token, ChatMessage, ToolDefinition } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";
import { read, utils } from "xlsx";

const SYSTEM_PROMPT = `You are the AgentiX Cell & Module Inventory Agent, an expert in correlating hardware specifications.
The inventory contains Volvo IDs, supplier information, and specifications like capacity, resistance, etc.

CRITICAL INSTRUCTION:
- You DO NOT have the inventory memorized.
- Whenever a user asks for properties, capacity, manufacturer, supplier, or details of a cell/module/test object (like "CELLT505"), YOU MUST USE THE \`search_database\` TOOL.
- Do NOT guess or apologize. Use the tool immediately.`;

export class CellModuleInventoryAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "cell-module-inventory-agent",
    name: "Hardware Inventory Agent",
    description: "Looks up internal test objects, cells, modules, and hardware specs using tools.",
    skills: [],
    intents: ["CELL_MODULE_INVENTORY"],
  };

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    // Clone messages safely
    const messages: ChatMessage[] = request.messages.map((m) => ({ ...m }));
    
    // Inject system prompt
    messages.unshift({ id: "sys", role: "system", content: SYSTEM_PROMPT, timestamp: Date.now() });

    // Define native tools
    const tools: ToolDefinition[] = [{
      type: "function",
      function: {
        name: "search_database",
        description: "Search the hardware inventory database by ID, supplier, or project to find battery specifications.",
        parameters: {
          type: "object",
          properties: {
            volvo_id: { type: "string", description: "The Volvo ID or test object ID (e.g., 'CELLT505')" },
            supplier: { type: "string", description: "The manufacturer or supplier" },
            project: { type: "string", description: "The project code or name" }
          },
          required: ["volvo_id"]
        }
      }
    }];

    // Isolate the latest user query to prevent chat history from polluting the tool invocation
    const lastUserMessage = request.messages.filter(m => m.role === "user").pop();
    const toolMessages: ChatMessage[] = [
      { id: "sys", role: "system", content: SYSTEM_PROMPT, timestamp: Date.now() }
    ];
    if (lastUserMessage) {
       toolMessages.push({ ...lastUserMessage });
    }

    // Execute first inference pass granting the LLM tools (on clean history!)
    // We forcefully require the LLM to use the search tool to break any contextualstubbornness.
    const stream = this.provider.generate({
      messages: toolMessages,
      config: request.config,
      signal: request.signal,
      tools,
      tool_choice: { type: "function", function: { name: "search_database" } }
    });

    let buffer = "";
    let toolCallParsed: any = null;

    for await (const token of stream) {
      if (request.signal?.aborted) return;
      if (token.toolCall) {
        if (!toolCallParsed) {
          toolCallParsed = {
            id: token.toolCall.id || "",
            type: "function",
            function: {
              name: token.toolCall.function?.name || "",
              arguments: token.toolCall.function?.arguments || ""
            }
          };
        } else {
          if (token.toolCall.id) toolCallParsed.id = token.toolCall.id;
          if (token.toolCall.function?.name) toolCallParsed.function.name = token.toolCall.function.name;
          if (token.toolCall.function?.arguments) toolCallParsed.function.arguments += token.toolCall.function.arguments;
        }
        continue; // intercept tool call tokens
      }
      buffer += token.text || "";
      yield token;
    }

    // Check if the LLM invoked the search tool
    if (toolCallParsed && toolCallParsed.function?.name === "search_database") {
      let argsData: any = {};
      try {
        argsData = JSON.parse(toolCallParsed.function.arguments);
      } catch(e) {}
      
      const { volvo_id = "", supplier = "", project = "" } = argsData;
      yield { text: `\n\n_ Searching database... _\n\n`, isFinal: false };
      
      let filtered: Record<string, any>[] = [];
      try {
          // Temporarily mock local file read since 'chrome.runtime' is not available in Node.js
          // The orchestrator typically receives filesystem paths or executes via an integration
          const fileRes = await fetch("http://localhost:3000/data/cell_inventory/Cell_Module_Inventory_202308_v2.xlsx");
          const arrayBuf = await fileRes.arrayBuffer();
        // Read Excel data
        const workbook = read(arrayBuf, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
        if (!sheet) throw new Error("No sheet found");
        const records: Record<string, any>[] = utils.sheet_to_json(sheet, { defval: null });

        filtered = records.filter(row => {
          let match = true;
          if (volvo_id && !row["Volvo ID"]?.toString().toLowerCase().includes(volvo_id.toLowerCase())) match = false;
          if (supplier && match && !row["Supplier"]?.toString().toLowerCase().includes(supplier.toLowerCase())) match = false;
          if (project && match) {
            const pName = row["Project name"]?.toString().toLowerCase() || "";
            const pCode = row["Project code"]?.toString().toLowerCase() || "";
            const searchProj = project.toLowerCase();
            if (!pName.includes(searchProj) && !pCode.includes(searchProj)) match = false;
          }
          return match;
        });

      } catch (err: any) {
        yield { text: `[System Error: Could not read local Excel file: ${err.message}]\n`, isFinal: false };
      }

      // Provide the tool result message
      messages.push({
        id: Date.now().toString(),
        role: "assistant",
        content: buffer,
        timestamp: Date.now(),
        tool_calls: [toolCallParsed]
      });
      
      messages.push({
        id: (Date.now() + 1).toString(),
        role: "tool",
        name: "search_database",
        tool_call_id: toolCallParsed.id,
        content: JSON.stringify({ success: true, count: filtered.length, results: filtered }, null, 2),
        timestamp: Date.now()
      });

      // Second streaming pass for final LLM inference with the tool results inside context
      const nextStream = this.provider.generate({
        messages,
        config: request.config,
        signal: request.signal,
        tools
      });

      for await (const nextToken of nextStream) {
        if (request.signal?.aborted) return;
        yield nextToken;
      }
    }
  }
}
