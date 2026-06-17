import type { ComplianceControl, ComplianceFramework } from "../types.ts";

export function getSOC2Controls(): ComplianceControl[] {
  const framework: ComplianceFramework = "SOC2";
  return [
    {
      controlId: "CC6.1",
      framework,
      name: "Logical and Physical Access Controls",
      description: "The entity implements logical access security software, infrastructure, and architectures over protected information assets.",
      category: "Access Control",
      requirements: [
        "Enforce identity-based access control for all agent actions",
        "Implement ring-based privilege levels",
        "Require authentication for inter-agent communication",
        "Maintain audit trails of all access attempts",
      ],
      evidenceTypes: ["identity_verification_records", "ring_enforcement_logs", "iatp_handshake_logs", "audit_trail_records"],
      mappedAgentixFeatures: ["AgentIdentity", "RingEnforcer", "IATPHandshake", "AuditLog"],
    },
    {
      controlId: "CC7.2",
      framework,
      name: "Monitoring and Risk Assessment",
      description: "The entity monitors system components and the operation of those components for anomalies indicative of unauthorized acts.",
      category: "Monitoring",
      requirements: [
        "Continuously monitor agent behavior for anomalies",
        "Detect trust regime changes and propagate impact",
        "Implement SLO monitoring and alerting",
        "Maintain circuit breakers for degraded services",
      ],
      evidenceTypes: ["trust_monitoring_logs", "regime_change_alerts", "slo_compliance_records", "circuit_breaker_logs"],
      mappedAgentixFeatures: ["TrustMiddleware", "RegimeDetector", "SLOEngine", "CircuitBreaker"],
    },
  ];
}
