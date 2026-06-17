export type BOMFieldCategory =
  | "IDENTITY"
  | "TRUST"
  | "POLICY"
  | "ACTION"
  | "CONTEXT"
  | "OUTCOME"
  | "LINEAGE";

export interface BOMField {
  name: string;
  category: BOMFieldCategory;
  value: unknown;
  source: string;
  confidence: number;
  inferred: boolean;
}

export interface DecisionBOM {
  decisionId: string;
  timestamp: string;
  agentId: string;
  actionRequested: string;
  outcome: string;
  fields: BOMField[];
  reconstructedAt: string;
  sourcesQueried: string[];
  completenessScore: number;
}

export interface AuditSource {
  queryByTrace(traceId: string, agentDid: string, timeWindow: { start: string; end: string }): Promise<AuditRecord[]>;
  name: string;
}

export interface TrustSource {
  getScoreAt(agentDid: string, timestamp: string): Promise<TrustRecord | null>;
  name: string;
}

export interface PolicySource {
  getRulesEvaluated(agentDid: string, timestamp: string): Promise<PolicyRecord[]>;
  name: string;
}

export interface TraceSource {
  getSpans(traceId: string): Promise<SpanRecord[]>;
  name: string;
}

export interface AuditRecord {
  entryId: string;
  timestamp: string;
  eventType: string;
  agentDid: string;
  action: string;
  decision: string;
  reason: string;
  traceId?: string;
  metadata?: Record<string, unknown>;
}

export interface TrustRecord {
  agentDid: string;
  timestamp: string;
  tier: string;
  compositeScore: number;
  dimensions: Record<string, number>;
}

export interface PolicyRecord {
  ruleId: string;
  action: string;
  result: string;
  timestamp: string;
  conditions: Record<string, unknown>;
}

export interface SpanRecord {
  spanId: string;
  traceId: string;
  operation: string;
  startTime: string;
  endTime: string;
  attributes: Record<string, unknown>;
}
