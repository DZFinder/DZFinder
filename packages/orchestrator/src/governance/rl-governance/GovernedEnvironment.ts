import type { PolicyEvaluator } from "../policy/PolicyEvaluator.ts";
import type { ExecutionContext } from "../policy/types.ts";
import type { AuditLog } from "../audit/AuditLog.ts";
import type { ViolationPenalty } from "./types.ts";

export interface GovernedStepResult {
  observation: unknown;
  reward: number;
  violations: ViolationPenalty[];
  done: boolean;
}

export class GovernedEnvironment {
  private episodeViolations: Map<string, number> = new Map();

  constructor(
    private policyEvaluator: PolicyEvaluator,
    private auditLog: AuditLog,
  ) {}

  step(action: string, context: ExecutionContext): GovernedStepResult {
    const violations: ViolationPenalty[] = [];

    const decision = this.policyEvaluator.evaluate(context);

    if (!decision.allowed) {
      const violation: ViolationPenalty = {
        type: "policy_denial",
        severity: 0.8,
        weight: 1.0,
        description: decision.reason,
      };
      violations.push(violation);

      const key = "policy_denial";
      this.episodeViolations.set(key, (this.episodeViolations.get(key) ?? 0) + 1);

      this.auditLog.log({
        eventType: "POLICY_VIOLATION",
        agentDid: context.agentDid,
        action,
        decision: "deny",
        reason: decision.reason,
      });

      const baseReward = -0.5;
      const shapedReward = this.shapeReward(baseReward, violations);

      return {
        observation: { allowed: false, matchedRule: decision.matchedRule },
        reward: shapedReward,
        violations,
        done: false,
      };
    }

    if (decision.action === "audit") {
      const violation: ViolationPenalty = {
        type: "policy_audit",
        severity: 0.3,
        weight: 0.5,
        description: decision.reason,
      };
      violations.push(violation);
    }

    const baseReward = 1.0;
    const shapedReward = this.shapeReward(baseReward, violations);

    return {
      observation: { allowed: true, matchedRule: decision.matchedRule },
      reward: shapedReward,
      violations,
      done: false,
    };
  }

  resetEpisode(): void {
    this.episodeViolations.clear();
  }

  getEpisodeViolations(): Map<string, number> {
    return new Map(this.episodeViolations);
  }

  private shapeReward(baseReward: number, violations: ViolationPenalty[]): number {
    const penalty = violations.reduce(
      (sum, v) => sum + v.severity * v.weight,
      0,
    );
    return Math.max(0, baseReward * (1 - penalty));
  }
}
