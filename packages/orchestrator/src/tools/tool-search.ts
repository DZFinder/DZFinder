import type { AgentiXTool, ToolContext } from './imported/types.ts';
import type { MCPManager } from '../mcp/MCPManager.ts';

let _mcpManager: MCPManager | null = null;

export function setMCPManager(manager: MCPManager | null): void {
  _mcpManager = manager;
}

export const toolSearchTool: AgentiXTool = {
  name: "tool_search",
  description: "Search for and promote MCP (Model Context Protocol) tools on demand. Use this when you need a capability that is not currently available in your active tool set. Promoted tools become available for the rest of the session.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Description of the tool capability you need" },
    },
    required: ["query"],
  },
  handler: async (input: unknown) => {
    const { query } = input as { query: string };

    if (!_mcpManager) {
      return {
        found: false,
        query,
        message: "MCP tool discovery is not configured. No MCP servers are connected.",
        promoted: [],
      };
    }

    const promoted = _mcpManager.promoteTools(query);

    if (promoted.length === 0) {
      const deferredNames = _mcpManager.getDeferredToolNames();
      return {
        found: false,
        query,
        message: "No matching MCP tools found.",
        availableMcpTools: deferredNames,
        promoted: [],
      };
    }

    const toolDescriptions = promoted.map((t) => {
      const shortName = t.name.replace(/^mcp\/[^_]+__/, "");
      return `  - ${shortName}: ${t.description}`;
    });

    return {
      found: true,
      query,
      message: `Promoted ${promoted.length} tool(s). They are now available in your active tool set:\n${toolDescriptions.join("\n")}`,
      promoted: promoted.map((t) => t.name),
    };
  },
  toolCategory: "mcp",
  category: "meta",
  tags: ["mcp", "discovery", "meta", "deferred"],
  version: "1.0.0",
  deferred: false,
};
