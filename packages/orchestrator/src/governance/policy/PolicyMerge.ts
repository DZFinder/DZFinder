import type { PolicyDocument, PolicyRule } from "./types.ts";

export function mergePolicies(policies: PolicyDocument[]): PolicyRule[] {
  if (policies.length === 0) return [];

  const ruleMap = new Map<string, PolicyRule>();
  const ordered: PolicyRule[] = [];

  for (const policy of policies) {
    for (const rule of policy.rules) {
      const existing = ruleMap.get(rule.name);

      if (existing) {
        if (rule.override) {
          if (existing.action === "deny") {
            continue;
          }
          ruleMap.set(rule.name, rule);
        } else {
          continue;
        }
      } else {
        ruleMap.set(rule.name, rule);
        ordered.push(rule);
      }
    }
  }

  const result = Array.from(ruleMap.values());
  result.sort((a, b) => b.priority - a.priority);
  return result;
}
