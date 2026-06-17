export type EventKind =
  | "POLICY_CHECK"
  | "POLICY_VIOLATION"
  | "TOOL_CALL_BLOCKED"
  | "PROMPT_INJECTION_DETECTED"
  | "IDENTITY_VERIFIED"
  | "IDENTITY_REJECTED"
  | "RESOURCE_ACCESS"
  | "ESCALATION_REQUESTED"
  | "CHECKPOINT_CREATED"
  | "ANOMALY_DETECTED"
  | "MCP_TOOL_POISONING"
  | "CONTENT_VIOLATION"
  | "KILL_SWITCH_ACTIVATED"
  | "TRUST_SCORE_CHANGED"
  | "DELEGATION_CREATED"
  | "RING_ELEVATED"
  | "RING_DEMOTED"
  | "GIT_GATE_PASSED"
  | "GIT_GATE_FAILED"
  | "GIT_GATE_FINDING"
  | "GIT_GATE_APPROVED";

export type DecisionOutcome = "allow" | "deny" | "escalate" | "warn";

export interface AuditEntry {
  entryId: string;
  timestamp: string;
  eventType: EventKind;
  agentDid: string;
  action: string;
  decision: DecisionOutcome;
  reason: string;
  resource?: string;
  targetDid?: string;
  argumentsHash?: string;
  policyDecision?: string;
  matchedRule?: string;
  policyVersion?: string;
  previousHash?: string;
  entryHash: string;
  traceId?: string;
  sessionId?: string;
  sandboxId?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditBackend {
  write(entry: AuditEntry): void;
  flush(): void;
  close?(): void;
}

export type SinkExportResult = 0 | 1 | 2;

export interface GovernanceEventSink {
  emit(events: AuditEntry[]): SinkExportResult;
  shutdown(timeoutMs?: number): boolean;
  forceFlush(timeoutMs?: number): boolean;
}
