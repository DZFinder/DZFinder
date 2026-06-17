import type { HookContext, HookRegistration } from "../hooks/HookManager.ts";
import type { MemoryStorage } from "./MemoryStorage.ts";

/**
 * MemoryPersistence handles automatic memory persistence via hooks.
 * It ensures memory is saved at key lifecycle events.
 */
export class MemoryPersistence {
  private storage: MemoryStorage;
  private logEnabled: boolean;

  constructor(storage: MemoryStorage, logEnabled: boolean = false) {
    this.storage = storage;
    this.logEnabled = logEnabled;
  }

  private log(message: string, data?: any): void {
    if (this.logEnabled) {
      console.log(`[MemoryPersistence] ${message}`, data ?? "");
    }
  }

  /**
   * Handle post-generate hook: save memory after each generation
   */
  private async handlePostGenerate(ctx: HookContext): Promise<void> {
    try {
      this.log("Post-generate: saving memory", { sessionId: ctx.sessionId, agentId: ctx.agentId });
      await this.storage.save();
      this.log("Post-generate: memory saved successfully");
    } catch (error: any) {
      this.log("Post-generate: failed to save memory", { error: error.message });
    }
  }

  /**
   * Handle session-end hook: force-save memory immediately
   */
  private async handleSessionEnd(ctx: HookContext): Promise<void> {
    try {
      this.log("Session-end: force-saving memory", { sessionId: ctx.sessionId });
      await this.storage.forceSave();
      this.log("Session-end: memory force-saved successfully");
    } catch (error: any) {
      this.log("Session-end: failed to force-save memory", { error: error.message });
    }
  }

  /**
   * Create hook registrations for memory persistence
   */
  createHooks(): HookRegistration[] {
    return [
      {
        id: "memory-persistence-post-generate",
        event: "post:generate",
        priority: 50,
        handler: (ctx: HookContext) => {
          this.handlePostGenerate(ctx);
        },
      },
      {
        id: "memory-persistence-session-end",
        event: "session:end",
        priority: 90,
        handler: (ctx: HookContext) => {
          this.handleSessionEnd(ctx);
        },
      },
    ];
  }

  /**
   * Enable or disable logging
   */
  setLogging(enabled: boolean): void {
    this.logEnabled = enabled;
  }

  /**
   * Get the underlying storage instance
   */
  getStorage(): MemoryStorage {
    return this.storage;
  }
}
