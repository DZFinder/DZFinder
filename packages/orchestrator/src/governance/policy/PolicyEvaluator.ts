import { performance } from "perf_hooks";
import type {
  PolicyDocument,
  PolicyRule,
  PolicyDecision,
  ExecutionContext,
  ExternalPolicyBackend,
  ConflictStrategy,
  PolicyAction,
} from "./types.ts";
import { discoverPolicies } from "./PolicyDiscovery.ts";
import { mergePolicies } from "./PolicyMerge.ts";

export class PolicyEvaluator {
  private policies: PolicyDocument[];
  private strategy: ConflictStrategy;
  private rootDir: string | undefined;
  private backends: ExternalPolicyBackend[];

  constructor(
    policies: PolicyDocument[],
    strategy?: ConflictStrategy,
    rootDir?: string,
    backends?: ExternalPolicyBackend[],
  ) {
    this.policies = policies;
    this.strategy = strategy ?? "DENY_OVERRIDES";
    this.rootDir = rootDir;
    this.backends = backends ?? [];
  }

  evaluate(context: ExecutionContext): PolicyDecision {
    try {
      return this._evaluate(context);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[FailClosed] Policy evaluation error in PolicyEvaluator.evaluate: ${message}`);
      return {
        allowed: false,
        action: "deny",
        matchedRule: null,
        reason: `Policy evaluation error: ${message}`,
        contextSnapshot: { ...context },
        timestamp: new Date().toISOString(),
        policyChain: [],
        backend: null,
        evaluationMs: 0,
      };
    }
  }

  private _evaluate(context: ExecutionContext): PolicyDecision {
    const start = performance.now();

    let rules: PolicyRule[];
    let policyChain: string[];

    if (this.rootDir && context.path) {
      const discovered = discoverPolicies(context.path, this.rootDir);
      const allDocs = [...this.policies, ...discovered];
      rules = mergePolicies(allDocs);
      policyChain = allDocs.map((p) => p.name);
    } else {
      rules = mergePolicies(this.policies);
      policyChain = this.policies.map((p) => p.name);
    }

    const sorted = [...rules].sort((a, b) => b.priority - a.priority);

    for (const rule of sorted) {
      if (this.evaluateCondition(rule.condition, context)) {
        const elapsed = performance.now() - start;
        const allowed = rule.action === "allow" || rule.action === "audit";
        return {
          allowed,
          action: rule.action,
          matchedRule: rule.name,
          reason: rule.message,
          contextSnapshot: { ...context },
          timestamp: new Date().toISOString(),
          policyChain,
          backend: null,
          evaluationMs: elapsed,
        };
      }
    }

    for (const backend of this.backends) {
      try {
        const result = backend.evaluate(context);
        if (result && typeof result.then === "function") {
          continue;
        }
      } catch {}
    }

    const defaults = this.policies[0]?.defaults;
    const defaultAction = defaults?.action ?? "allow";
    const elapsed = performance.now() - start;

    return {
      allowed: defaultAction === "allow" || defaultAction === "audit",
      action: defaultAction,
      matchedRule: null,
      reason: "No policy rule matched; default action applied",
      contextSnapshot: { ...context },
      timestamp: new Date().toISOString(),
      policyChain,
      backend: null,
      evaluationMs: elapsed,
    };
  }

  async evaluateAsync(context: ExecutionContext): Promise<PolicyDecision> {
    const syncResult = this.evaluate(context);

    for (const backend of this.backends) {
      try {
        const result = await backend.evaluate(context);
        if (result) {
          if (this.strategy === "DENY_OVERRIDES" && !result.allowed) {
            return {
              ...result,
              matchedRule: null,
              contextSnapshot: { ...context },
              timestamp: new Date().toISOString(),
              policyChain: syncResult.policyChain,
              backend: backend.name,
            } as PolicyDecision;
          }
        }
      } catch {}
    }

    return syncResult;
  }

  private evaluateCondition(
    condition: { field: string; operator: string; value: unknown },
    context: ExecutionContext,
  ): boolean {
    try {
      const fieldValue = context[condition.field];

      switch (condition.operator) {
        case "eq":
          return fieldValue === condition.value;
        case "ne":
          return fieldValue !== condition.value;
        case "gt":
          return typeof fieldValue === "number" && typeof condition.value === "number" && fieldValue > condition.value;
        case "lt":
          return typeof fieldValue === "number" && typeof condition.value === "number" && fieldValue < condition.value;
        case "gte":
          return typeof fieldValue === "number" && typeof condition.value === "number" && fieldValue >= condition.value;
        case "lte":
          return typeof fieldValue === "number" && typeof condition.value === "number" && fieldValue <= condition.value;
        case "in":
          return Array.isArray(condition.value) && condition.value.includes(fieldValue);
        case "contains":
          return String(fieldValue).includes(String(condition.value));
        case "matches":
          return new RegExp(condition.value as string, "i").test(String(fieldValue));
        default:
          return false;
      }
    } catch {
      return false;
    }
  }
}
