import type { ToolDefinition } from "@agentix/inference";
import type { AgentiXTool, ToolContext } from "./imported/types.ts";

/**
 * ToolRegistry bridges AgentiXTool definitions (imported metadata + handlers)
 * with the ToolDefinition format the inference provider expects for LLM function-calling.
 *
 * Usage in the Orchestrator:
 *   const registry = new ToolRegistry(allTools);
 *   // Pass to any agent that supports tool-calling:
 *   request.tools = registry.toToolDefinitions();
 *   // When the LLM triggers a tool call:
 *   const result = await registry.call(toolName, input);
 */
export class ToolRegistry {
  private readonly tools: Map<string, AgentiXTool>;

  constructor(tools: AgentiXTool[] = []) {
    this.tools = new Map(tools.map((t) => [t.name, t]));
  }

  /** Register additional tools at runtime */
  register(...tools: AgentiXTool[]): void {
    for (const tool of tools) {
      this.tools.set(tool.name, tool);
    }
  }

  /** All registered tools */
  getAll(): AgentiXTool[] {
    return Array.from(this.tools.values());
  }

  /** Get a subset of tools by category */
  getByCategory(category: string): AgentiXTool[] {
    return this.getAll().filter((t) => t.category === category);
  }

  /** Get a subset of tools matching any of the given tags */
  getByTags(...tags: string[]): AgentiXTool[] {
    const set = new Set(tags);
    return this.getAll().filter((t) => t.tags?.some((tag) => set.has(tag)));
  }

  /**
   * Convert registered AgentiXTools to ToolDefinition[] for passing to the
   * inference provider's `generate({ tools })` call.
   */
  toToolDefinitions(filter?: (tool: AgentiXTool) => boolean): ToolDefinition[] {
    const list = filter ? this.getAll().filter(filter) : this.getAll();
    return list
      .filter((t) => !t.deprecated)
      .map((t) => ({
        type: "function" as const,
        function: {
          name: t.name.replace(/\//g, "__"), // LLM names can't contain slashes
          description: t.description,
          parameters: t.inputSchema as ToolDefinition["function"]["parameters"],
        },
      }));
  }

  /** Get a tool by name */
  get(name: string): AgentiXTool | undefined {
    return this.tools.get(name) ?? this.tools.get(name.replace(/__/g, "/"));
  }

  /** Get tools marked as deferred */
  getDeferredTools(): AgentiXTool[] {
    return this.getAll().filter((t) => t.deferred);
  }

  /**
   * Dispatch a tool call by its LLM-facing name (slashes replaced with __).
   * Returns the stringified result or an error description.
   */
  async call(llmName: string, input: unknown, context?: ToolContext): Promise<string> {
    // Reverse the slash→__ substitution
    const toolName = llmName.replace(/__/g, "/");
    const tool = this.tools.get(toolName);

    if (!tool) {
      return JSON.stringify({ error: `Unknown tool: ${llmName}` });
    }

    try {
      const result = await tool.handler(input, context);
      return typeof result === "string" ? result : JSON.stringify(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return JSON.stringify({ error: msg });
    }
  }

  /**
   * Dispatch a tool call and return the raw result (not stringified).
   */
  async callRaw(llmName: string, input: unknown, context?: ToolContext): Promise<unknown> {
    const toolName = llmName.replace(/__/g, "/");
    const tool = this.tools.get(toolName);

    if (!tool) {
      throw new Error(`Unknown tool: ${llmName}`);
    }

    return tool.handler(input, context);
  }
}
