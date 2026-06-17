import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import { BaseAgent } from "../agents/BaseAgent.ts";
import type { MemoryManager } from "../memory/MemoryManager.ts";

export class DynamicContextMiddleware extends AgentMiddleware {
  readonly name = "dynamicContext";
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

    const dynamicParts: string[] = [];

    const dateStr = new Date().toISOString().split("T")[0];
    dynamicParts.push(`Current date: ${dateStr}`);

    const memoryInjection = await this.memoryManager.formatMemoryForInjection(10);
    if (memoryInjection) {
      dynamicParts.push(`User memory:\n${memoryInjection}`);
    } else {
      const memoryContext = this.memoryManager.getStorage().getContextSummary();
      if (memoryContext) {
        dynamicParts.push(`User memory: ${memoryContext}`);
      }
    }

    if (ctx.agent && ctx.agent instanceof BaseAgent) {
      const agentDynamic = ctx.agent.buildDynamicContext(ctx.request as import("../types.ts").AgentRequest);
      const dateLine = `Current date: ${dateStr}`;
      const withoutDate = agentDynamic.replace(dateLine, "").trim();
      if (withoutDate) {
        const existing = new Set(dynamicParts);
        for (const line of withoutDate.split("\n")) {
          if (line && !existing.has(line)) {
            dynamicParts.push(line);
          }
        }
      }
    } else if (ctx.continuity) {
      // Handle continuity even when no agent is set (e.g. in tests)
      const c = ctx.continuity;
      const parts: string[] = [];
      if (c.activeAgent) parts.push(`Active agent: ${c.activeAgent}`);
      if (c.currentPhase) parts.push(`Phase: ${c.currentPhase}`);
      if (c.activeTasks.length > 0) parts.push(`Active tasks: ${c.activeTasks.join(", ")}`);
      if (c.openQuestions.length > 0) parts.push(`Open questions: ${c.openQuestions.join("; ")}`);
      if (parts.length > 0) dynamicParts.push(`Session context: ${parts.join("; ")}`);
    }

    const dynamicContent = dynamicParts.join("\n");
    const reminder = BaseAgent.formatSystemReminder(dynamicContent);

    if (!reminder) {
      await next();
      return;
    }

    const messages = [...ctx.request.messages];
    const original = messages[firstUserIdx]!;
    messages[firstUserIdx] = {
      ...original,
      content: `${reminder}\n${original.content}`,
    };

    ctx.request = { ...ctx.request, messages };
    ctx.metadata.dynamicContextInjected = true;
    await next();
  }
}
