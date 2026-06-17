import {
  AgentMiddleware,
  type MiddlewareContext,
  type NextFn,
} from "../../middleware/AgentMiddleware.ts";
import { RingEnforcer } from "./RingEnforcer.ts";
import { RingManager } from "./RingManager.ts";
import { GovernanceDeniedError } from "../fail-closed/types.ts";

export class RingMiddleware extends AgentMiddleware {
  readonly name = "rings";

  private readonly _enforcer = new RingEnforcer();

  constructor(private readonly _ringManager: RingManager) {
    super();
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (ctx.agentDid) {
      const ringLevel = this._ringManager.getRingLevel(ctx.agentDid);
      ctx.metadata.ringLevel = ringLevel;

      const toolName = ctx.metadata.intendedTool as string | undefined;
      if (toolName && !this._enforcer.enforce(ringLevel, toolName)) {
        const required = this._enforcer.getRequiredRing(toolName);
        throw new GovernanceDeniedError(
          "ring-enforcement",
          `Agent ring ${ringLevel} insufficient for tool "${toolName}" (requires ring ${required})`,
        );
      }
    }

    await next();
  }
}
