import { AgentMiddleware, type MiddlewareContext, type NextFn } from "./AgentMiddleware.ts";
import { getSandboxProvider } from "../tools/sandbox.ts";
import type { SandboxContext } from "../sandbox/SandboxProvider.ts";

export class SandboxMiddleware extends AgentMiddleware {
  readonly name = "sandbox";

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const provider = getSandboxProvider();
    if (!provider) {
      await next();
      return;
    }

    let sandboxCtx: SandboxContext | null = null;
    try {
      sandboxCtx = await provider.acquire(ctx.sessionId);
      ctx.metadata.sandboxId = sandboxCtx.sandboxId;
      ctx.metadata.sandboxBasePath = sandboxCtx.basePath;
      await next();
    } finally {
      if (sandboxCtx) {
        await provider.release(sandboxCtx.sandboxId).catch(() => {});
      }
    }
  }
}
