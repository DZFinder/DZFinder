import { v4 as uuidv4 } from "../_uuid.ts";
import type {
  DecisionBOM,
  BOMField,
  AuditSource,
  TrustSource,
  PolicySource,
  TraceSource,
} from "./types.ts";

const REQUIRED_FIELDS = [
  "agent_identity",
  "trust_score_at_decision",
  "policy_rules_evaluated",
  "action_type",
  "decision_outcome",
] as const;

export class DecisionBOMReconstructor {
  constructor(
    private auditSource: AuditSource,
    private trustSource: TrustSource,
    private policySource: PolicySource,
    private traceSource: TraceSource,
  ) {}

  async reconstruct(
    decisionId: string,
    timestamp: string,
    agentId: string,
  ): Promise<DecisionBOM> {
    const fields: BOMField[] = [];
    const sourcesQueried: string[] = [];

    const timeWindow = {
      start: new Date(new Date(timestamp).getTime() - 5000).toISOString(),
      end: new Date(new Date(timestamp).getTime() + 5000).toISOString(),
    };

    // Phase 1: Audit enrichment
    sourcesQueried.push(this.auditSource.name);
    try {
      const auditRecords = await this.auditSource.queryByTrace(
        decisionId,
        agentId,
        timeWindow,
      );
      if (auditRecords.length > 0) {
        const record = auditRecords[0]!;
        fields.push({
          name: "agent_identity",
          category: "IDENTITY",
          value: record.agentDid,
          source: this.auditSource.name,
          confidence: 1.0,
          inferred: false,
        });
        fields.push({
          name: "action_type",
          category: "ACTION",
          value: record.action,
          source: this.auditSource.name,
          confidence: 1.0,
          inferred: false,
        });
        fields.push({
          name: "decision_outcome",
          category: "OUTCOME",
          value: record.decision,
          source: this.auditSource.name,
          confidence: 1.0,
          inferred: false,
        });
        fields.push({
          name: "decision_reason",
          category: "OUTCOME",
          value: record.reason,
          source: this.auditSource.name,
          confidence: 1.0,
          inferred: false,
        });
      } else {
        fields.push({
          name: "agent_identity",
          category: "IDENTITY",
          value: agentId,
          source: "inferred",
          confidence: 0.5,
          inferred: true,
        });
      }
    } catch {
      fields.push({
        name: "agent_identity",
        category: "IDENTITY",
        value: agentId,
        source: "inferred",
        confidence: 0.3,
        inferred: true,
      });
    }

    // Phase 2: Trust enrichment
    sourcesQueried.push(this.trustSource.name);
    try {
      const trustRecord = await this.trustSource.getScoreAt(agentId, timestamp);
      if (trustRecord) {
        fields.push({
          name: "trust_score_at_decision",
          category: "TRUST",
          value: trustRecord.compositeScore,
          source: this.trustSource.name,
          confidence: 1.0,
          inferred: false,
        });
        fields.push({
          name: "trust_tier",
          category: "TRUST",
          value: trustRecord.tier,
          source: this.trustSource.name,
          confidence: 1.0,
          inferred: false,
        });
      } else {
        fields.push({
          name: "trust_score_at_decision",
          category: "TRUST",
          value: null,
          source: "inferred",
          confidence: 0.0,
          inferred: true,
        });
      }
    } catch {
      fields.push({
        name: "trust_score_at_decision",
        category: "TRUST",
        value: null,
        source: "error",
        confidence: 0.0,
        inferred: true,
      });
    }

    // Phase 3: Policy enrichment
    sourcesQueried.push(this.policySource.name);
    try {
      const policyRecords = await this.policySource.getRulesEvaluated(agentId, timestamp);
      fields.push({
        name: "policy_rules_evaluated",
        category: "POLICY",
        value: policyRecords.map((r) => ({
          ruleId: r.ruleId,
          action: r.action,
          result: r.result,
        })),
        source: this.policySource.name,
        confidence: policyRecords.length > 0 ? 1.0 : 0.0,
        inferred: policyRecords.length === 0,
      });
      if (policyRecords.length > 0) {
        const denied = policyRecords.filter((r) => r.result === "deny");
        if (denied.length > 0) {
          fields.push({
            name: "policy_denial_reasons",
            category: "POLICY",
            value: denied.map((r) => r.ruleId),
            source: this.policySource.name,
            confidence: 1.0,
            inferred: false,
          });
        }
      }
    } catch {
      fields.push({
        name: "policy_rules_evaluated",
        category: "POLICY",
        value: [],
        source: "error",
        confidence: 0.0,
        inferred: true,
      });
    }

    // Phase 4: Trace enrichment
    sourcesQueried.push(this.traceSource.name);
    try {
      const spans = await this.traceSource.getSpans(decisionId);
      if (spans.length > 0) {
        fields.push({
          name: "distributed_trace_spans",
          category: "LINEAGE",
          value: spans.map((s) => ({
            spanId: s.spanId,
            operation: s.operation,
            startTime: s.startTime,
            endTime: s.endTime,
          })),
          source: this.traceSource.name,
          confidence: 1.0,
          inferred: false,
        });
        const duration = spans.reduce((acc, s) => {
          const start = new Date(s.startTime).getTime();
          const end = new Date(s.endTime).getTime();
          return acc + (end - start);
        }, 0);
        fields.push({
          name: "total_trace_duration_ms",
          category: "CONTEXT",
          value: duration,
          source: this.traceSource.name,
          confidence: 0.9,
          inferred: true,
        });
      }
    } catch {
      // Trace data unavailable - non-critical
    }

    const populatedRequired = REQUIRED_FIELDS.filter((rf) =>
      fields.some(
        (f) => f.name === rf && f.confidence > 0 && f.value !== null,
      ),
    ).length;

    const completenessScore =
      REQUIRED_FIELDS.length > 0
        ? populatedRequired / REQUIRED_FIELDS.length
        : 0;

    const outcomeField = fields.find((f) => f.name === "decision_outcome");

    return {
      decisionId,
      timestamp,
      agentId,
      actionRequested:
        (fields.find((f) => f.name === "action_type")?.value as string) ?? "",
      outcome: (outcomeField?.value as string) ?? "unknown",
      fields,
      reconstructedAt: new Date().toISOString(),
      sourcesQueried,
      completenessScore,
    };
  }
}
