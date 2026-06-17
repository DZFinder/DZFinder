export type ComplianceFramework =
  | "OWASP_AGENTIC"
  | "NIST_AI_RMF"
  | "EU_AI_ACT"
  | "SOC2"
  | "GDPR";

export interface ComplianceControl {
  controlId: string;
  framework: ComplianceFramework;
  name: string;
  description: string;
  category: string;
  requirements: string[];
  evidenceTypes: string[];
  mappedAgentixFeatures: string[];
}

export type ViolationSeverity = "critical" | "high" | "medium" | "low";

export interface ComplianceViolation {
  violationId: string;
  timestamp: string;
  agentDid: string;
  actionType: string;
  controlId: string;
  framework: ComplianceFramework;
  severity: ViolationSeverity;
  description: string;
  evidence: Record<string, unknown>;
  remediated: boolean;
  remediatedAt?: string;
  remediationNotes?: string;
}

export interface ComplianceReport {
  reportId: string;
  generatedAt: string;
  framework: ComplianceFramework;
  periodStart: string;
  periodEnd: string;
  totalControls: number;
  controlsMet: number;
  controlsPartial: number;
  controlsFailed: number;
  complianceScore: number;
  violations: ComplianceViolation[];
  recommendations: string[];
}

export interface ComplianceEvidence {
  controlId: string;
  satisfied: boolean;
  partial: boolean;
  evidence: Record<string, unknown>;
}
