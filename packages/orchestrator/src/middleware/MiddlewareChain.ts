import type { AgentMiddleware, MiddlewareContext, NextFn } from "./AgentMiddleware.ts";
import type { Token } from "@agentix/inference";

export class MiddlewareChain {
  private middlewares: AgentMiddleware[] = [];

  use(middleware: AgentMiddleware): this {
    this.middlewares.push(middleware);
    return this;
  }

  async execute(ctx: MiddlewareContext): Promise<void> {
    let index = 0;

    const dispatch = async (): Promise<void> => {
      if (index >= ctx.middlewares.length) return;
      const mw = ctx.middlewares[index];
      if (!mw) return;
      index++;
      await mw.handle(ctx, dispatch);
    };

    const chain = this.middlewares;
    ctx.middlewares = chain;
    await dispatch();
  }

  get names(): string[] {
    return this.middlewares.map((m) => m.name);
  }
}
