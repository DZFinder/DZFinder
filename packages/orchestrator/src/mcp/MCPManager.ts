import type { MCPServerConfig, MCPToolDefinition } from "./types.ts";
import { MCPClient } from "./MCPClient.ts";
import { mcpToolToAgentiXTool, buildDeferredToolsPrompt } from "./MCPToolAdapter.ts";
import type { AgentiXTool } from "../tools/imported/types.ts";
import type { ToolRegistry } from "../tools/ToolRegistry.ts";
import type { MCPSecurityGateway } from "../governance/mcp-gateway/MCPSecurityGateway.ts";
import type { MCPRisk } from "../governance/mcp-gateway/types.ts";

export class MCPManager {
  private clients: Map<string, MCPClient> = new Map();
  private registry: ToolRegistry | null = null;
  private _promotedTools: Set<string> = new Set();
  private _initialized = false;
  private _securityGateway: MCPSecurityGateway | null = null;
  private _blockOnCritical = true;
  private _blockOnHigh = true;

  get initialized(): boolean {
    return this._initialized;
  }

  getPromotedToolNames(): string[] {
    return Array.from(this._promotedTools);
  }

  setToolRegistry(registry: ToolRegistry): void {
    this.registry = registry;
  }

  setSecurityGateway(gateway: MCPSecurityGateway, options?: { blockOnCritical?: boolean; blockOnHigh?: boolean }): void {
    this._securityGateway = gateway;
    if (options?.blockOnCritical !== undefined) this._blockOnCritical = options.blockOnCritical;
    if (options?.blockOnHigh !== undefined) this._blockOnHigh = options.blockOnHigh;
  }

  async initialize(servers: MCPServerConfig[]): Promise<void> {
    if (this._initialized) return;

    for (const config of servers) {
      if (config.disabled) continue;
      try {
        const client = new MCPClient(config);
        await client.connect();
        this.clients.set(config.name, client);

        if (this.registry) {
          for (const mcpTool of client.tools) {
            if (this._securityGateway) {
              const verification = this._securityGateway.verify(mcpTool.name, config.name, mcpTool);
              if (!verification.trusted) {
                const criticalRisks = verification.risks.filter((r: MCPRisk) => r.severity === "critical");
                const highRisks = verification.risks.filter((r: MCPRisk) => r.severity === "high");
                if ((this._blockOnCritical && criticalRisks.length > 0) ||
                    (this._blockOnHigh && highRisks.length > 0)) {
                  console.warn(`[MCPManager] Blocked tool "${mcpTool.name}" from "${config.name}": ${verification.risks.map((r: MCPRisk) => `[${r.severity}] ${r.type}: ${r.description}`).join("; ")}`);
                  continue;
                }
              }
              this._securityGateway.registerBaseline(mcpTool.name, mcpTool);
            }

            const agentixTool = mcpToolToAgentiXTool(mcpTool, config.name, client);
            this.registry.register(agentixTool);
          }
        }
      } catch (err) {
        console.warn(`[MCPManager] Failed to connect to "${config.name}": ${err instanceof Error ? err.message : err}`);
      }
    }

    this._initialized = true;
  }

  async shutdown(): Promise<void> {
    for (const client of this.clients.values()) {
      await client.disconnect().catch(() => {});
    }
    this.clients.clear();
    this._initialized = false;
  }

  searchTools(query: string): Array<{ tool: AgentiXTool; serverName: string }> {
    const results: Array<{ tool: AgentiXTool; serverName: string }> = [];
    const q = query.toLowerCase();

    for (const [serverName, client] of this.clients) {
      for (const mcpTool of client.tools) {
        const nameMatch = mcpTool.name.toLowerCase().includes(q);
        const descMatch = mcpTool.description.toLowerCase().includes(q);
        if (nameMatch || descMatch) {
          const agentixTool = mcpToolToAgentiXTool(mcpTool, serverName, client);
          results.push({ tool: agentixTool, serverName });
        }
      }
    }

    return results;
  }

  promoteTools(query: string): AgentiXTool[] {
    const matches = this.searchTools(query);

    const promoted: AgentiXTool[] = [];
    for (const { tool, serverName } of matches) {
      if (!this.registry) break;

      const existing = this.registry.get(tool.name);
      if (existing && !existing.deferred) {
        promoted.push(existing);
        continue;
      }

      if (this._securityGateway) {
        const mcpTool = this.clients.get(serverName)?.tools.find(t => t.name === tool.name);
        if (mcpTool) {
          const verification = this._securityGateway.verify(tool.name, serverName, mcpTool);
          if (!verification.trusted) {
            const criticalRisks = verification.risks.filter((r: MCPRisk) => r.severity === "critical");
            const highRisks = verification.risks.filter((r: MCPRisk) => r.severity === "high");
            if ((this._blockOnCritical && criticalRisks.length > 0) ||
                (this._blockOnHigh && highRisks.length > 0)) {
              console.warn(`[MCPManager] Blocked promotion of tool "${tool.name}" from "${serverName}": ${verification.risks.map((r: MCPRisk) => `[${r.severity}] ${r.type}`).join("; ")}`);
              continue;
            }
          }
        }
      }

      const promotedTool: AgentiXTool = { ...tool, deferred: false };
      this.registry.register(promotedTool);
      this._promotedTools.add(tool.name);
      promoted.push(promotedTool);
    }

    return promoted;
  }

  getDeferredToolNames(): string[] {
    if (!this.registry) return [];
    return this.registry
      .getDeferredTools()
      .filter((t) => t.toolCategory === "mcp")
      .map((t) => t.name);
  }

  buildDeferredToolsPrompt(): string {
    if (!this.registry) return "";
    const deferredMcp = this.registry
      .getAll()
      .filter((t) => t.toolCategory === "mcp" && t.deferred);
    return buildDeferredToolsPrompt(deferredMcp);
  }

  getServerNames(): string[] {
    return Array.from(this.clients.keys());
  }

  getServerTools(serverName: string): MCPToolDefinition[] {
    return this.clients.get(serverName)?.tools ?? [];
  }
}
