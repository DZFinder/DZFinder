import {
  AgentMiddleware,
  type MiddlewareContext,
  type NextFn,
} from "../../middleware/AgentMiddleware.ts";
import { SLOEngine } from "./SLOEngine.ts";
import { CircuitBreaker } from "./CircuitBreaker.ts";
import type { CircuitBreakerConfig } from "./types.ts";

const DEFAULT_CB_CONFIG: CircuitBreakerConfig = {
  name: "llm-provider",
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  halfOpenMaxRequests: 3,
};

export class SREMiddleware extends AgentMiddleware {
  readonly name = "sre";

  private readonly _circuitBreaker: CircuitBreaker;

  constructor(
    private readonly _sloEngine: SLOEngine,
    cbConfig?: Partial<CircuitBreakerConfig>,
  ) {
    super();
    this._circuitBreaker = new CircuitBreaker({
      ...DEFAULT_CB_CONFIG,
      ...cbConfig,
    });
  }

  get circuitBreaker(): CircuitBreaker {
    return this._circuitBreaker;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    const intent = ctx.intent ?? "unknown";
    const startTime = Date.now();

    ctx.metadata.sreStartTime = startTime;

    try {
      await next();
    } catch (err) {
      this._sloEngine.recordFailure(`${intent}_success_rate`);
      this._circuitBreaker.execute(async () => {}).catch(() => {});
      throw err;
    }

    const elapsed = Date.now() - startTime;
    const sloName = `${intent}_latency`;

    this._sloEngine.recordSuccess(`${intent}_success_rate`);

    const slo = this._sloEngine.getStatus(sloName);
    if (slo && elapsed <= slo.windowMs * slo.target) {
      this._sloEngine.recordSuccess(sloName);
    } else if (slo) {
      this._sloEngine.recordFailure(sloName);
    }

    ctx.metadata.sreElapsedMs = elapsed;
  }
}
