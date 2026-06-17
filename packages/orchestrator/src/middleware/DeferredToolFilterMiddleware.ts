import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";

export class DeferredToolFilterMiddleware extends AgentMiddleware {
  readonly name = "deferredToolFilter";

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const originalCall = ctx.tools.call.bind(ctx.tools);

    ctx.tools.call = async (
      name: string,
      input: unknown,
      context?: import("../tools/imported/types.ts").ToolContext,
    ): Promise<string> => {
      const toolName = name.replace(/__/g, "/");
      const tool = ctx.tools.get(toolName);
      if (tool?.deferred) {
        return JSON.stringify({
          error: `Tool "${name}" is deferred and must be promoted first via tool_search.`,
        });
      }
      return originalCall(name, input, context);
    };

    await next();
  }
}
