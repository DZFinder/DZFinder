import type { AgentiXTool, ToolContext } from "../tools/imported/types.ts";
import type { MCPToolDefinition, MCPToolCallResult, MCPServerConfig } from "./types.ts";
import type { MCPClient } from "./MCPClient.ts";

export function mcpToolToAgentiXTool(
  mcpTool: MCPToolDefinition,
  serverName: string,
  client: MCPClient,
): AgentiXTool {
  const prefixedName = `mcp/${serverName}__${mcpTool.name}`;

  return {
    name: prefixedName,
    description: mcpTool.description || `MCP tool: ${mcpTool.name} from ${serverName}`,
    inputSchema: mcpTool.inputSchema,
    handler: async (input: unknown, _context?: ToolContext) => {
      const args = (input ?? {}) as Record<string, unknown>;

      try {
        const result: MCPToolCallResult = await client.callTool(mcpTool.name, args);

        if (result.isError) {
          const errorText = result.content
            .filter((c) => c.type === "text")
            .map((c) => c.text)
            .join("\n");
          return { error: errorText || "MCP tool returned an error", tool: prefixedName };
        }

        const textParts = result.content
          .filter((c) => c.type === "text")
          .map((c) => c.text);

        const nonTextParts = result.content
          .filter((c) => c.type !== "text")
          .map((c) => {
            if (c.type === "image") return `[Image: ${c.mimeType}]`;
            if (c.type === "resource") return `[Resource: ${c.text}]`;
            return `[${c.type}]`;
          });

        const allParts = [...textParts, ...nonTextParts];
        return allParts.length > 0 ? allParts.join("\n") : { result: "Tool completed with no output" };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return { error: `MCP tool "${mcpTool.name}" failed: ${msg}`, tool: prefixedName };
      }
    },
    toolCategory: "mcp",
    category: "mcp",
    tags: ["mcp", serverName, mcpTool.name],
    deferred: true,
  };
}

export function buildDeferredToolsPrompt(tools: AgentiXTool[]): string {
  const mcpTools = tools.filter((t) => t.toolCategory === "mcp" && t.deferred);
  if (mcpTools.length === 0) return "";

  const lines = mcpTools.map((t) => {
    const shortName = t.name.replace(/^mcp\/[^_]+__/, "");
    const server = t.name.match(/^mcp\/([^_]+)__/)?.[1] ?? "unknown";
    return `  - ${shortName} (from ${server}): ${t.description}`;
  });

  return [
    "<available-deferred-tools>",
    "The following tools are available but NOT in your active tool set. Use the tool_search tool to promote them on demand.",
    ...lines,
    "</available-deferred-tools>",
  ].join("\n");
}
