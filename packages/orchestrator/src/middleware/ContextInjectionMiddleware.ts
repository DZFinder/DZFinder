import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import type { MemoryManager } from "../memory/MemoryManager.ts";

export class ContextInjectionMiddleware extends AgentMiddleware {
  readonly name = "contextInjection";
  private memoryManager: MemoryManager;

  constructor(memoryManager: MemoryManager) {
    super();
    this.memoryManager = memoryManager;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (ctx.request.messages.length === 0) {
      await next();
      return;
    }

    const firstUserIdx = ctx.request.messages.findIndex((m) => m.role === "user");
    if (firstUserIdx === -1) {
      await next();
      return;
    }

    const memoryContext = this.memoryManager.getStorage().getContextSummary();
    const dateStr = new Date().toISOString().split("T")[0];
    const injection = [memoryContext, `Current date: ${dateStr}`].filter(Boolean).join("\n\n");

    if (!injection) {
      await next();
      return;
    }

    const messages = [...ctx.request.messages];
    const original = messages[firstUserIdx]!;
    messages[firstUserIdx] = {
      ...original,
      content: `${injection}\n\n${original.content}`,
    };

    ctx.request = { ...ctx.request, messages };
    ctx.metadata.contextInjected = true;
    await next();
  }
}
