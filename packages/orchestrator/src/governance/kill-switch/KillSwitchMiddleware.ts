import {
  AgentMiddleware,
  type MiddlewareContext,
  type NextFn,
} from "../../middleware/AgentMiddleware.ts";
import { KillSwitch } from "./KillSwitch.ts";
import { GovernanceDeniedError } from "../fail-closed/types.ts";

export class KillSwitchMiddleware extends AgentMiddleware {
  readonly name = "killSwitch";

  constructor(private readonly _killSwitch: KillSwitch) {
    super();
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (ctx.agentDid && this._killSwitch.isKilled(ctx.agentDid)) {
      const record = this._killSwitch.getRecord(ctx.agentDid);
      throw new GovernanceDeniedError(
        "kill-switch",
        `Agent terminated: ${record?.reason ?? "unknown"}`,
      );
    }

    await next();
  }
}
