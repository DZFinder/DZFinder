import type { ComplianceControl, ComplianceFramework } from "../types.ts";

export function getEUAIActControls(): ComplianceControl[] {
  const framework: ComplianceFramework = "EU_AI_ACT";
  return [
    {
      controlId: "EU-AI-ACT-ART9",
      framework,
      name: "Risk Management System",
      description: "High-risk AI systems must have a risk management system identifying and mitigating risks throughout the system lifecycle.",
      category: "Risk Management",
      requirements: [
        "Implement continuous risk identification and analysis",
        "Apply risk mitigation measures proportionate to risk level",
        "Test and validate risk management measures",
        "Document risk management processes and outcomes",
      ],
      evidenceTypes: ["risk_assessment_records", "policy_evaluation_results", "trust_score_records", "audit_trail_records"],
      mappedAgentixFeatures: ["PolicyEngine", "TrustScorer", "AuditLog", "ComplianceEngine"],
    },
    {
      controlId: "EU-AI-ACT-ART13",
      framework,
      name: "Transparency and Information Provision",
      description: "High-risk AI systems must be designed to ensure sufficient transparency for deployers to interpret outputs and use appropriately.",
      category: "Transparency",
      requirements: [
        "Provide clear documentation of agent decision processes",
        "Enable post-hoc decision reconstruction",
        "Record and expose audit trails",
        "Generate compliance reports on demand",
      ],
      evidenceTypes: ["audit_trail_records", "decision_bom_records", "compliance_reports", "explanation_records"],
      mappedAgentixFeatures: ["AuditLog", "DecisionBOM", "ComplianceEngine", "GovernanceMiddleware"],
    },
    {
      controlId: "EU-AI-ACT-ART14",
      framework,
      name: "Human Oversight",
      description: "High-risk AI systems must allow effective human oversight during the period of use.",
      category: "Human Oversight",
      requirements: [
        "Implement human-in-the-loop interrupt mechanisms",
        "Provide kill switch for emergency termination",
        "Enable trust-based access restrictions",
        "Support escalation to human operators",
      ],
      evidenceTypes: ["hitl_interrupt_records", "kill_switch_records", "trust_score_records", "escalation_records"],
      mappedAgentixFeatures: ["HITLInterruptMiddleware", "KillSwitch", "TrustScorer", "RingEnforcer"],
    },
    {
      controlId: "EU-AI-ACT-ART15",
      framework,
      name: "Accuracy, Robustness and Cybersecurity",
      description: "High-risk AI systems must achieve appropriate levels of accuracy, robustness, and cybersecurity.",
      category: "Quality & Security",
      requirements: [
        "Enforce quality gates on agent outputs",
        "Implement prompt injection defense mechanisms",
        "Maintain circuit breakers and SLOs for robustness",
        "Verify tool integrity and detect supply chain attacks",
      ],
      evidenceTypes: ["quality_gate_results", "prompt_defense_grades", "circuit_breaker_logs", "tool_verification_records"],
      mappedAgentixFeatures: ["QualityGate", "PromptDefenseEvaluator", "CircuitBreaker", "MCPSecurityGateway"],
    },
  ];
}
