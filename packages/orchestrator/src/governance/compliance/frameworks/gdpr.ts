import type { ComplianceControl, ComplianceFramework } from "../types.ts";

export function getGDPRControls(): ComplianceControl[] {
  const framework: ComplianceFramework = "GDPR";
  return [
    {
      controlId: "GDPR-ART5",
      framework,
      name: "Principles Relating to Processing of Personal Data",
      description: "Personal data must be processed lawfully, fairly, and transparently with purpose limitation, data minimization, and integrity/confidentiality.",
      category: "Data Protection Principles",
      requirements: [
        "Implement data minimization in agent inputs and outputs",
        "Sanitize and redact PII from agent communications",
        "Enforce purpose limitation through policy rules",
        "Maintain integrity through audit trails and cryptographic verification",
        "Support data subject rights through audit trail access",
      ],
      evidenceTypes: ["sanitizer_reports", "policy_evaluation_results", "audit_trail_records", "delta_chain_verification"],
      mappedAgentixFeatures: ["Sanitizer", "PolicyEngine", "AuditLog", "CryptoDeltaEngine"],
    },
    {
      controlId: "GDPR-ART22",
      framework,
      name: "Automated Individual Decision-Making",
      description: "Data subjects have the right not to be subject to solely automated decisions producing legal or similarly significant effects, with safeguards including human intervention.",
      category: "Automated Decision-Making",
      requirements: [
        "Implement human-in-the-loop for significant decisions",
        "Provide explainable decision records via Decision BOM",
        "Enable human override through kill switch",
        "Support appeal/contest of automated decisions",
        "Maintain complete audit trail for decision reconstruction",
      ],
      evidenceTypes: ["hitl_interrupt_records", "decision_bom_records", "kill_switch_records", "audit_trail_records"],
      mappedAgentixFeatures: ["HITLInterruptMiddleware", "DecisionBOM", "KillSwitch", "AuditLog"],
    },
  ];
}
