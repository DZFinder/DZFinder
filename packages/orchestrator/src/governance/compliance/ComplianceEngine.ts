import { v4 as uuidv4 } from "../_uuid.ts";
import type {
  ComplianceFramework,
  ComplianceControl,
  ComplianceViolation,
  ComplianceReport,
  ComplianceEvidence,
  ViolationSeverity,
} from "./types.ts";
import { getOWASPControls } from "./frameworks/owasp-agentic.ts";
import { getNISTControls } from "./frameworks/nist-rmf.ts";
import { getEUAIActControls } from "./frameworks/eu-ai-act.ts";
import { getSOC2Controls } from "./frameworks/soc2.ts";
import { getGDPRControls } from "./frameworks/gdpr.ts";

const FRAMEWORK_CONTROLS: Record<ComplianceFramework, () => ComplianceControl[]> = {
  OWASP_AGENTIC: getOWASPControls,
  NIST_AI_RMF: getNISTControls,
  EU_AI_ACT: getEUAIActControls,
  SOC2: getSOC2Controls,
  GDPR: getGDPRControls,
};

export class ComplianceEngine {
  private violations: Map<string, ComplianceViolation> = new Map();

  getControls(framework: ComplianceFramework): ComplianceControl[] {
    const loader = FRAMEWORK_CONTROLS[framework];
    if (!loader) return [];
    return loader();
  }

  checkCompliance(
    framework: ComplianceFramework,
    evidence: ComplianceEvidence[],
  ): ComplianceViolation[] {
    const controls = this.getControls(framework);
    const violations: ComplianceViolation[] = [];

    for (const control of controls) {
      const ev = evidence.find((e) => e.controlId === control.controlId);
      if (!ev || (!ev.satisfied && !ev.partial)) {
        const violation: ComplianceViolation = {
          violationId: uuidv4(),
          timestamp: new Date().toISOString(),
          agentDid: "",
          actionType: "compliance_check",
          controlId: control.controlId,
          framework,
          severity: "high",
          description: `Control ${control.controlId} (${control.name}) has no evidence of compliance.`,
          evidence: {},
          remediated: false,
        };
        violations.push(violation);
        this.violations.set(violation.violationId, violation);
      } else if (ev.partial) {
        const violation: ComplianceViolation = {
          violationId: uuidv4(),
          timestamp: new Date().toISOString(),
          agentDid: "",
          actionType: "compliance_check",
          controlId: control.controlId,
          framework,
          severity: "medium",
          description: `Control ${control.controlId} (${control.name}) is only partially satisfied.`,
          evidence: ev.evidence,
          remediated: false,
        };
        violations.push(violation);
        this.violations.set(violation.violationId, violation);
      }
    }

    return violations;
  }

  generateReport(
    framework: ComplianceFramework,
    periodStart: string,
    periodEnd: string,
  ): ComplianceReport {
    const controls = this.getControls(framework);
    const totalControls = controls.length;

    const allViolations = Array.from(this.violations.values()).filter(
      (v) => v.framework === framework,
    );

    const violatedControlIds = new Set(allViolations.map((v) => v.controlId));
    const partialControlIds = new Set(
      allViolations
        .filter((v) => v.severity === "medium")
        .map((v) => v.controlId),
    );

    const controlsMet = controls.filter(
      (c) => !violatedControlIds.has(c.controlId),
    ).length;
    const controlsPartial = controls.filter(
      (c) => partialControlIds.has(c.controlId),
    ).length;
    const controlsFailed = controls.filter(
      (c) =>
        violatedControlIds.has(c.controlId) &&
        !partialControlIds.has(c.controlId),
    ).length;

    const complianceScore =
      totalControls > 0
        ? Math.round((controlsMet / totalControls) * 100)
        : 0;

    const recommendations: string[] = [];
    for (const v of allViolations.filter((v) => !v.remediated)) {
      const control = controls.find((c) => c.controlId === v.controlId);
      if (control) {
        recommendations.push(
          `Remediate ${control.controlId}: ${control.mappedAgentixFeatures.join(", ")}`,
        );
      }
    }

    return {
      reportId: uuidv4(),
      generatedAt: new Date().toISOString(),
      framework,
      periodStart,
      periodEnd,
      totalControls,
      controlsMet,
      controlsPartial,
      controlsFailed,
      complianceScore,
      violations: allViolations,
      recommendations: [...new Set(recommendations)],
    };
  }

  remediateViolation(violationId: string, notes: string): boolean {
    const violation = this.violations.get(violationId);
    if (!violation) return false;
    violation.remediated = true;
    violation.remediatedAt = new Date().toISOString();
    violation.remediationNotes = notes;
    return true;
  }

  getViolation(violationId: string): ComplianceViolation | undefined {
    return this.violations.get(violationId);
  }

  getViolations(framework?: ComplianceFramework): ComplianceViolation[] {
    const all = Array.from(this.violations.values());
    if (framework) return all.filter((v) => v.framework === framework);
    return all;
  }
}
