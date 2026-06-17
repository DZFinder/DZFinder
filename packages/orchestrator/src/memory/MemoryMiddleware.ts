import { AgentMiddleware, type MiddlewareContext, type NextFn } from "../middleware/AgentMiddleware.ts";
import type { MemoryManager } from "./MemoryManager.ts";

export class MemoryMiddleware extends AgentMiddleware {
  readonly name = "memory";
  private memoryManager: MemoryManager;
  private queue: Array<{
    sessionId: string;
    agentId: string;
    intent: string;
    inputSummary: string;
    outputSummary: string;
  }> = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly flushDebounceMs = 2000;

  constructor(memoryManager: MemoryManager) {
    super();
    this.memoryManager = memoryManager;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    await next();

    const lastUserMsg = [...ctx.request.messages].reverse().find((m) => m.role === "user");
    const inputSummary = (typeof lastUserMsg?.content === "string" ? lastUserMsg.content : JSON.stringify(lastUserMsg?.content ?? "")).slice(0, 200);

    this.queue.push({
      sessionId: ctx.sessionId,
      agentId: ctx.agent?.capability.id ?? "unknown",
      intent: ctx.intent ?? "unknown",
      inputSummary,
      outputSummary: ctx.collectedOutput.slice(0, 500),
    });

    this.scheduleFlush();
    
    // Trigger AutoDream scheduling after each conversation turn
    // This ensures any accumulated facts will be consolidated after conversation settles
    this.memoryManager.scheduleDream();
  }

  private scheduleFlush(): void {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flush().catch(() => {});
      this.flushTimer = null;
    }, this.flushDebounceMs);
  }

  private async flush(): Promise<void> {
    const batch = this.queue.splice(0, this.queue.length);
    const storage = this.memoryManager.getStorage();
    for (const record of batch) {
      await storage.recordInteraction({
        timestamp: Date.now(),
        intent: record.intent,
        agentId: record.agentId,
        inputSummary: record.inputSummary,
        outputSummary: record.outputSummary,
      });
    }
  }

  dispose(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush().catch(() => {});
  }
}
