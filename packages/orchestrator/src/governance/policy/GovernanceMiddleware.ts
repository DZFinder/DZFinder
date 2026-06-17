import { AgentMiddleware, type MiddlewareContext, type NextFn } from "../../middleware/AgentMiddleware.ts";
import type { PolicyEvaluator } from "./PolicyEvaluator.ts";
import type { AuditLog } from "../audit/AuditLog.ts";
import type { ExecutionContext } from "./types.ts";
import { GovernanceDeniedError } from "../fail-closed/types.ts";

export class GovernanceMiddleware extends AgentMiddleware {
  readonly name = "governance";
  private evaluator: PolicyEvaluator;
  private auditLog: AuditLog | null;

  constructor(evaluator: PolicyEvaluator, auditLog?: AuditLog | null) {
    super();
    this.evaluator = evaluator;
    this.auditLog = auditLog ?? null;
  }

  async handle(ctx: MiddlewareContext, next: NextFn): Promise<void> {
    if (!this.evaluator) {
      await next();
      return;
    }

    const execContext: ExecutionContext = {
      agentId: ctx.agent?.capability.id ?? "unknown",
      agentDid: ctx.agentDid ?? "",
      sessionId: ctx.sessionId,
      toolName: (ctx.metadata.toolName as string) ?? "",
      toolArguments: ctx.metadata.toolArguments,
      callCount: (ctx.metadata.callCount as number) ?? 0,
      tokenUsage: (ctx.metadata.tokenUsage as number) ?? 0,
      trustScore: ctx.metadata.trustScore as number | undefined,
      trustTier: ctx.metadata.trustTier as string | undefined,
      ringLevel: ctx.metadata.ringLevel as number | undefined,
    };

    if (ctx.metadata.path) {
      execContext.path = ctx.metadata.path as string;
    }

    const decision = this.evaluator.evaluate(execContext);

    if (!decision.allowed) {
      this.auditLog?.log({
        eventType: "TOOL_CALL_BLOCKED",
        agentDid: execContext.agentDid,
        action: execContext.toolName || "unknown",
        decision: "deny",
        reason: decision.reason,
        metadata: {
          matchedRule: decision.matchedRule,
          policyChain: decision.policyChain,
          evaluationMs: decision.evaluationMs,
        },
      });

      throw new GovernanceDeniedError(
        decision.matchedRule ?? "policy",
        decision.reason,
      );
    }

    this.auditLog?.log({
      eventType: "POLICY_CHECK",
      agentDid: execContext.agentDid,
      action: execContext.toolName || "unknown",
      decision: "allow",
      reason: decision.reason,
      metadata: {
        matchedRule: decision.matchedRule,
        policyChain: decision.policyChain,
        evaluationMs: decision.evaluationMs,
      },
    });

    await next();
  }
}
