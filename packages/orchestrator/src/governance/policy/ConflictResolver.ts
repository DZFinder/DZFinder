import type { PolicyDecision, ConflictStrategy, PolicyScope } from "./types.ts";

const SCOPE_ORDER: Record<PolicyScope, number> = {
  agent: 3,
  organization: 2,
  tenant: 1,
  global: 0,
};

export class ConflictResolver {
  resolve(candidates: PolicyDecision[], strategy: ConflictStrategy): PolicyDecision {
    if (candidates.length === 0) {
      return {
        allowed: false,
        action: "deny",
        matchedRule: null,
        reason: "No policy decisions to resolve",
        contextSnapshot: {},
        timestamp: new Date().toISOString(),
        policyChain: [],
        backend: null,
        evaluationMs: 0,
      };
    }

    if (candidates.length === 1) return candidates[0]!;

    switch (strategy) {
      case "DENY_OVERRIDES": {
        const denials = candidates.filter((c) => !c.allowed);
        if (denials.length > 0) {
          return denials.sort((a, b) => (b.evaluationMs - a.evaluationMs))[0]!;
        }
        return candidates.sort((a, b) => (b.evaluationMs - a.evaluationMs))[0]!;
      }

      case "ALLOW_OVERRIDES": {
        const allows = candidates.filter((c) => c.allowed);
        if (allows.length > 0) {
          return allows.sort((a, b) => (b.evaluationMs - a.evaluationMs))[0]!;
        }
        return candidates.sort((a, b) => (b.evaluationMs - a.evaluationMs))[0]!;
      }

      case "PRIORITY_FIRST_MATCH": {
        return candidates.sort((a, b) => (b.evaluationMs - a.evaluationMs))[0]!;
      }

      case "MOST_SPECIFIC_WINS": {
        return candidates.sort((a, b) => {
          const scopeA = SCOPE_ORDER[(a.contextSnapshot as any)?.scope as PolicyScope] ?? 0;
          const scopeB = SCOPE_ORDER[(b.contextSnapshot as any)?.scope as PolicyScope] ?? 0;
          if (scopeA !== scopeB) return scopeB - scopeA;
          return b.evaluationMs - a.evaluationMs;
        })[0]!;
      }

      default:
        return candidates[0]!;
    }
  }
}
