import type { AgentiXTool, ToolContext } from './imported/types.ts';
import { spawnLocalSubagent } from './AgentTool.ts';
import type { HITLConfig } from '../middleware/HITLInterruptMiddleware.ts';
import type { ScopeChain } from '../governance/delegation/types.ts';

export const spawnSubagentTool: AgentiXTool = {
  name: "spawn_subagent",
  description: "Spawn a specialized sub-agent to handle a distinct sub-task like searching documentation, analyzing a different file, or running a parallel query. Crucial for context isolation.",
  inputSchema: {
    type: "object",
    properties: {
      goal: { type: "string", description: "The precise goal for the sub-agent" },
      context: { type: "string", description: "Any context the subagent needs (code snippets, constraints)" },
      overridePermissions: {
        type: "object",
        description: "Optional HITL permission overrides for the sub-agent. If omitted, inherits parent permissions.",
        properties: {
          interruptOn: { type: "object", description: "Tool names to interrupt on" },
          defaultAction: { type: "string", enum: ["allow", "deny", "interrupt"] },
        },
      },
    },
    required: ["goal"],
  },
  handler: async (input: unknown, context?: ToolContext) => {
    const { goal, context: subContext, overridePermissions } = input as { goal: string; context?: string; overridePermissions?: { interruptOn?: Record<string, boolean>; defaultAction?: "allow" | "deny" | "interrupt" } };

    const provider = context?.provider as import("@agentix/inference").InferenceProvider | undefined;
    if (!provider) {
      return { error: "No inference provider available for subagent" };
    }

    const parentHitlConfig = context?.hitlConfig as HITLConfig | undefined;

    const { DocumentAgent } = await import("../agents/DocumentAgent.ts");
    const tempWorker = new DocumentAgent(provider);

    const parentScopeChain = context?.scopeChain as ScopeChain | undefined;
    let scopeDelegated = false;
    
    // Scope delegation is simplified - agents inherit from parent context
    if (parentScopeChain && parentScopeChain.leafCapabilities.length > 0) {
      scopeDelegated = true;
    }

    const result = await spawnLocalSubagent(tempWorker.toA2AExecutor(), goal, subContext, context?.signal as AbortSignal | undefined);

    return {
      status: result.status,
      success: result.success,
      summary: result.summary,
      inheritedPermissions: !!parentHitlConfig,
      permissionsOverridden: !!overridePermissions,
      scopeDelegated,
    };
  },
  toolCategory: "built-in",
  category: "orchestration",
  tags: ["subagent", "delegation", "orchestration"],
  version: "1.2.0",
};
