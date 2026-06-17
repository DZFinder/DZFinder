import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";

export class ToolErrorHandlingMiddleware extends AgentMiddleware {
  readonly name = "toolErrorHandling";

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const originalCall = ctx.tools.call.bind(ctx.tools);

    ctx.tools.call = async (name: string, input: unknown, context?: import("../tools/imported/types.ts").ToolContext): Promise<string> => {
      try {
        return await originalCall(name, input, context);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.metadata.toolErrors = [
          ...((ctx.metadata.toolErrors as string[]) ?? []),
          `${name}: ${msg}`,
        ];
        return JSON.stringify({ error: `Tool "${name}" failed: ${msg}` });
      }
    };

    await next();
  }
}
