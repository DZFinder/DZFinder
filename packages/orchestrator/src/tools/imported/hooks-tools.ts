import type { AgentiXTool } from './types.ts';
import { MemoryManager } from '../../MemoryManager.ts';

// Hook registry: in-process storage for registered hooks
interface HookEntry { id: string; event: string; handler: string; description?: string; priority?: number; enabled: boolean; registeredAt: string; callCount: number; }
const hookRegistry = new Map<string, HookEntry>();
let hookIdCounter = 1;

function makeHookId(event: string) { return `hook_${event.replace(/[^a-z0-9]/gi, "_")}_${hookIdCounter++}`; }

export const preEditHookTool: AgentiXTool = {
  name: "hooks/pre-edit",
  description: "Register or fire a pre-edit hook that runs before file modifications",
  inputSchema: { type: "object", properties: { action: { type: "string", enum: ["register", "fire"], default: "fire" }, handler: { type: "string" }, filePath: { type: "string" }, content: { type: "string" } }, required: ["action"] },
  handler: async (input: unknown) => {
    const { action = "fire", handler, filePath, content } = input as { action?: string; handler?: string; filePath?: string; content?: string };
    if (action === "register" && handler) {
      const id = makeHookId("pre-edit");
      hookRegistry.set(id, { id, event: "pre-edit", handler, enabled: true, registeredAt: new Date().toISOString(), callCount: 0 });
      return { registered: true, hookId: id };
    }
    // fire: log the event
    const hooks = Array.from(hookRegistry.values()).filter(h => h.event === "pre-edit" && h.enabled);
    for (const h of hooks) h.callCount++;
    await MemoryManager.recordFact("hooks", `pre-edit fired: file=${filePath ?? "unknown"}, hooks=${hooks.length}`);
    return { fired: true, event: "pre-edit", filePath, hooksTriggered: hooks.length };
  },
  category: "hooks", tags: ["hooks", "pre-edit"], version: "1.0.0",
};

export const postEditHookTool: AgentiXTool = {
  name: "hooks/post-edit",
  description: "Register or fire a post-edit hook that runs after file modifications",
  inputSchema: { type: "object", properties: { action: { type: "string", enum: ["register", "fire"], default: "fire" }, handler: { type: "string" }, filePath: { type: "string" } }, required: ["action"] },
  handler: async (input: unknown) => {
    const { action = "fire", handler, filePath } = input as { action?: string; handler?: string; filePath?: string };
    if (action === "register" && handler) {
      const id = makeHookId("post-edit");
      hookRegistry.set(id, { id, event: "post-edit", handler, enabled: true, registeredAt: new Date().toISOString(), callCount: 0 });
      return { registered: true, hookId: id };
    }
    const hooks = Array.from(hookRegistry.values()).filter(h => h.event === "post-edit" && h.enabled);
    for (const h of hooks) h.callCount++;
    await MemoryManager.recordFact("hooks", `post-edit fired: file=${filePath ?? "unknown"}`);
    return { fired: true, event: "post-edit", filePath, hooksTriggered: hooks.length };
  },
  category: "hooks", tags: ["hooks", "post-edit"], version: "1.0.0",
};

export const preCommandHookTool: AgentiXTool = {
  name: "hooks/pre-command",
  description: "Register or fire a pre-command hook",
  inputSchema: { type: "object", properties: { action: { type: "string", enum: ["register", "fire"], default: "fire" }, command: { type: "string" }, handler: { type: "string" } }, required: ["action"] },
  handler: async (input: unknown) => {
    const { action = "fire", command, handler } = input as { action?: string; command?: string; handler?: string };
    if (action === "register" && handler) {
      const id = makeHookId("pre-command");
      hookRegistry.set(id, { id, event: "pre-command", handler, enabled: true, registeredAt: new Date().toISOString(), callCount: 0 });
      return { registered: true, hookId: id };
    }
    const hooks = Array.from(hookRegistry.values()).filter(h => h.event === "pre-command" && h.enabled);
    for (const h of hooks) h.callCount++;
    return { fired: true, event: "pre-command", command, hooksTriggered: hooks.length };
  },
  category: "hooks", tags: ["hooks", "pre-command"], version: "1.0.0",
};

export const postCommandHookTool: AgentiXTool = {
  name: "hooks/post-command",
  description: "Register or fire a post-command hook",
  inputSchema: { type: "object", properties: { action: { type: "string", enum: ["register", "fire"], default: "fire" }, command: { type: "string" }, exitCode: { type: "number" }, handler: { type: "string" } }, required: ["action"] },
  handler: async (input: unknown) => {
    const { action = "fire", command, exitCode, handler } = input as { action?: string; command?: string; exitCode?: number; handler?: string };
    if (action === "register" && handler) {
      const id = makeHookId("post-command");
      hookRegistry.set(id, { id, event: "post-command", handler, enabled: true, registeredAt: new Date().toISOString(), callCount: 0 });
      return { registered: true, hookId: id };
    }
    const hooks = Array.from(hookRegistry.values()).filter(h => h.event === "post-command" && h.enabled);
    for (const h of hooks) h.callCount++;
    return { fired: true, event: "post-command", command, exitCode, hooksTriggered: hooks.length };
  },
  category: "hooks", tags: ["hooks", "post-command"], version: "1.0.0",
};

export const routeHookTool: AgentiXTool = {
  name: "hooks/route",
  description: "Route an event to the appropriate hook handler based on event type",
  inputSchema: { type: "object", properties: { event: { type: "string" }, payload: { type: "object", additionalProperties: true } }, required: ["event"] },
  handler: async (input: unknown) => {
    const { event, payload } = input as { event: string; payload?: Record<string, unknown> };
    const hooks = Array.from(hookRegistry.values()).filter(h => h.event === event && h.enabled);
    for (const h of hooks) h.callCount++;
    return { routed: true, event, matchedHooks: hooks.length, handlers: hooks.map(h => h.handler), payload };
  },
  category: "hooks", tags: ["hooks", "route"], version: "1.0.0",
};

export const explainHookTool: AgentiXTool = {
  name: "hooks/explain",
  description: "Explain what a hook does and when it is triggered",
  inputSchema: { type: "object", properties: { hookId: { type: "string" } }, required: ["hookId"] },
  handler: async (input: unknown) => {
    const { hookId } = input as { hookId: string };
    const hook = hookRegistry.get(hookId);
    if (!hook) return { found: false, hookId };
    return { found: true, hook, description: `Hook '${hookId}' fires on '${hook.event}', has been called ${hook.callCount} times.` };
  },
  category: "hooks", tags: ["hooks", "explain"], version: "1.0.0",
};

export const pretrainHookTool: AgentiXTool = {
  name: "hooks/pretrain",
  description: "Record a hook interaction for future training/improvement",
  inputSchema: { type: "object", properties: { hookId: { type: "string" }, outcome: { type: "string" }, feedback: { type: "string" } }, required: ["hookId", "outcome"] },
  handler: async (input: unknown) => {
    const { hookId, outcome, feedback } = input as { hookId: string; outcome: string; feedback?: string };
    const hook = hookRegistry.get(hookId);
    const fact = `Hook ${hookId} (${hook?.event ?? "unknown"}): outcome=${outcome}${feedback ? `, feedback=${feedback}` : ""}`;
    await MemoryManager.recordFact("hooks_training", fact);
    return { recorded: true, hookId, outcome };
  },
  category: "hooks", tags: ["hooks", "pretrain", "learning"], version: "1.0.0",
};

export const getHooksMetricsTool: AgentiXTool = {
  name: "hooks/metrics",
  description: "Get metrics about hook usage and performance",
  inputSchema: { type: "object", properties: {} },
  handler: async (_input: unknown) => {
    const hooks = Array.from(hookRegistry.values());
    const byEvent: Record<string, number> = {};
    for (const h of hooks) { byEvent[h.event] = (byEvent[h.event] ?? 0) + 1; }
    return { totalHooks: hooks.length, enabled: hooks.filter(h => h.enabled).length, totalFires: hooks.reduce((s, h) => s + h.callCount, 0), byEvent };
  },
  category: "hooks", tags: ["hooks", "metrics"], version: "1.0.0",
};

export const listHooksTool: AgentiXTool = {
  name: "hooks/list",
  description: "List all registered hooks",
  inputSchema: { type: "object", properties: { event: { type: "string" } } },
  handler: async (input: unknown) => {
    const { event } = (input ?? {}) as { event?: string };
    let hooks = Array.from(hookRegistry.values());
    if (event) hooks = hooks.filter(h => h.event === event);
    return { hooks: hooks.map(h => ({ id: h.id, event: h.event, enabled: h.enabled, callCount: h.callCount })), count: hooks.length };
  },
  category: "hooks", tags: ["hooks", "list"], version: "1.0.0",
};

export const hooksTools: AgentiXTool[] = [
  preEditHookTool, postEditHookTool, preCommandHookTool, postCommandHookTool,
  routeHookTool, explainHookTool, pretrainHookTool, getHooksMetricsTool, listHooksTool,
];
export default hooksTools;
