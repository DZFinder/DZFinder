export interface GovernanceDecision {
  allowed: boolean;
  action: "allow" | "deny";
  reason: string;
  error: boolean;
}

export class GovernanceDeniedError extends Error {
  readonly matchedRule: string;
  readonly reason: string;

  constructor(matchedRule: string, reason: string) {
    super(`Governance denied: [${matchedRule}] ${reason}`);
    this.name = "GovernanceDeniedError";
    this.matchedRule = matchedRule;
    this.reason = reason;
  }
}
