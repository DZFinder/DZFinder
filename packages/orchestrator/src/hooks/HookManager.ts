import type { ChatMessage } from "@agentix/inference";

// ─── Hook Types ───────────────────────────────────────────────────────────────

export type HookEvent =
  | "session:start"
  | "session:end"
  | "pre:generate"
  | "post:generate"
  | "pre:tool"
  | "post:tool"
  | "error"
  | "governance:policy_check"
  | "governance:tool_blocked"
  | "governance:trust_changed"
  | "governance:kill_switch";

export interface HookContext {
  sessionId: string;
  event: HookEvent;
  timestamp: number;
  messages?: ChatMessage[];
  agentId?: string;
  toolName?: string;
  toolArgs?: unknown;
  toolResult?: string;
  output?: string;
  error?: Error;
  metadata?: Record<string, unknown>;
}

export type HookHandler = (ctx: HookContext) => Promise<void> | void;

export interface HookRegistration {
  id: string;
  event: HookEvent;
  handler: HookHandler;
  priority?: number;
}

// ─── HookManager ──────────────────────────────────────────────────────────────

export class HookManager {
  private hooks: Map<HookEvent, HookRegistration[]> = new Map();

  register(reg: HookRegistration): void {
    const list = this.hooks.get(reg.event) ?? [];
    list.push(reg);
    list.sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
    this.hooks.set(reg.event, list);
  }

  unregister(id: string): void {
    for (const [event, list] of this.hooks) {
      this.hooks.set(event, list.filter((h) => h.id !== id));
    }
  }

  async emit(ctx: HookContext): Promise<void> {
    const list = this.hooks.get(ctx.event) ?? [];
    for (const hook of list) {
      try {
        await hook.handler(ctx);
      } catch (err) {
        console.error(`[HookManager] Hook "${hook.id}" failed on ${ctx.event}:`, err);
      }
    }
  }

  getRegistered(event?: HookEvent): HookRegistration[] {
    if (event) return this.hooks.get(event) ?? [];
    return Array.from(this.hooks.values()).flat();
  }

  clear(): void {
    this.hooks.clear();
  }
}
