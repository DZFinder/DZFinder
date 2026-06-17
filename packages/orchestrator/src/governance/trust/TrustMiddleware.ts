import {
  AgentMiddleware,
  type MiddlewareContext,
  type NextFn,
} from "../../middleware/AgentMiddleware.ts";
import { TrustScorer } from "./TrustScorer.ts";
import type { TrustSignal } from "./types.ts";

export class TrustMiddleware extends AgentMiddleware {
  readonly name = "trust";

  constructor(private readonly _scorer: TrustScorer) {
    super();
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (ctx.agentDid) {
      const score = this._scorer.getScore(ctx.agentDid);
      ctx.metadata.trustScore = score.totalScore;
      ctx.metadata.trustTier = score.tier;
    }

    await next();

    if (ctx.agentDid) {
      const signals = this._extractSignals(ctx);
      for (const signal of signals) {
        this._scorer.recordSignal(ctx.agentDid, signal);
      }
    }
  }

  private _extractSignals(ctx: MiddlewareContext): TrustSignal[] {
    const signals: TrustSignal[] = [];
    const qualityResult = ctx.metadata.qualityGateResult as
      | { passed: boolean; score: number }
      | undefined;
    if (qualityResult) {
      signals.push({
        dimension: "output_quality",
        value: qualityResult.passed ? 0.8 : 0.2,
        source: "quality-gate",
        weight: 1.0,
      });
    }

    const shieldFindings = ctx.metadata.shieldFindings as
      | Array<{ severity: string }>
      | undefined;
    if (shieldFindings && shieldFindings.length > 0) {
      const hasCritical = shieldFindings.some(
        (f) => f.severity === "critical",
      );
      signals.push({
        dimension: "security_posture",
        value: hasCritical ? 0.1 : 0.5,
        source: "shield-scanner",
        weight: 1.0,
      });
    }

    const governanceDecision = ctx.metadata.governanceDecision as
      | { allowed: boolean }
      | undefined;
    if (governanceDecision) {
      signals.push({
        dimension: "policy_compliance",
        value: governanceDecision.allowed ? 0.9 : 0.1,
        source: "governance",
        weight: 1.0,
      });
    }

    return signals;
  }
}
