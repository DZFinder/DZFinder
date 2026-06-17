import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";

const DEFAULT_MAX_CONCURRENT = 3;

export class SubagentLimitMiddleware extends AgentMiddleware {
  readonly name = "subagentLimit";
  private maxConcurrent: number;
  private activeCount = 0;

  constructor(maxConcurrent?: number) {
    super();
    this.maxConcurrent = maxConcurrent ?? DEFAULT_MAX_CONCURRENT;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (this.activeCount >= this.maxConcurrent) {
      ctx.metadata.subagentLimited = true;
      ctx.collectedOutput = `[Subagent limit reached (${this.maxConcurrent} concurrent). Request queued or simplified.]`;
      return;
    }

    this.activeCount++;
    try {
      await next();
    } finally {
      this.activeCount--;
    }
  }
}
