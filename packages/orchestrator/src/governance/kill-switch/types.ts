export type KillReason =
  | "policy_violation"
  | "trust_score_critical"
  | "resource_abuse"
  | "security_breach"
  | "manual"
  | "slo_exhausted";

export interface TerminationRecord {
  agentDid: string;
  reason: KillReason;
  terminatedAt: string;
  terminatedBy: string | null;
  activeTasks: string[];
  finalTrustScore: number;
}
