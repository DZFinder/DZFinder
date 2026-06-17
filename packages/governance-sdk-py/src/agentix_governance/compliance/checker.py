from __future__ import annotations

from typing import Any


class ComplianceChecker:
    OWASP_CONTROLS: list[dict[str, Any]] = [
        {
            "controlId": "OWASP-A1",
            "name": "Broken Access Control",
            "description": "Restrict unauthorized agent actions through policy enforcement",
            "requirements": [
                "All agent actions must be authorized by policy",
                "Policy decisions must be logged",
                "Default-deny policy posture",
            ],
            "mappedFeatures": ["policy-engine", "audit-trail", "identity-registry"],
        },
        {
            "controlId": "OWASP-A2",
            "name": "Cryptographic Failures",
            "description": "Protect sensitive data with strong cryptography",
            "requirements": [
                "Audit chain integrity via SHA-256 hashing",
                "Merkle chain verification for tamper detection",
                "DID-based identity verification",
            ],
            "mappedFeatures": ["merkle-chain", "agent-did", "audit-entry"],
        },
        {
            "controlId": "OWASP-A3",
            "name": "Injection",
            "description": "Prevent injection attacks in policy evaluation and agent execution",
            "requirements": [
                "Input sanitization in policy conditions",
                "Sandboxed agent execution",
                "Regex pattern validation",
            ],
            "mappedFeatures": ["policy-evaluator", "sandbox-execution"],
        },
        {
            "controlId": "OWASP-A5",
            "name": "Security Misconfiguration",
            "description": "Ensure secure default configurations",
            "requirements": [
                "Default-deny policy action",
                "Explicit enablement required for rules",
                "No wildcard permissions",
            ],
            "mappedFeatures": ["policy-defaults", "rule-enabled-flag"],
        },
        {
            "controlId": "OWASP-A7",
            "name": "Identification and Authentication Failures",
            "description": "Verify agent identities before authorizing actions",
            "requirements": [
                "DID-based agent identification",
                "Identity registry for agent verification",
                "Authentication before policy evaluation",
            ],
            "mappedFeatures": ["agent-did", "identity-registry"],
        },
    ]

    NIST_CONTROLS: list[dict[str, Any]] = [
        {
            "controlId": "NIST-AC-2",
            "name": "Account Management",
            "description": "Manage agent identities and access throughout lifecycle",
            "requirements": [
                "Agent identity registration",
                "DID-based identification",
                "Identity lifecycle tracking",
            ],
            "mappedFeatures": ["identity-registry", "agent-did"],
        },
        {
            "controlId": "NIST-AU-2",
            "name": "Audit Events",
            "description": "Capture audit events for all governance-relevant actions",
            "requirements": [
                "All policy decisions must be audited",
                "Audit entries must contain full decision context",
                "Chain integrity must be verifiable",
            ],
            "mappedFeatures": ["audit-entry", "merkle-chain", "policy-decision"],
        },
        {
            "controlId": "NIST-AU-10",
            "name": "Non-repudiation",
            "description": "Ensure audit trail integrity prevents tampering",
            "requirements": [
                "Hash-chained audit entries",
                "Merkle chain verification",
                "Tamper-evident log structure",
            ],
            "mappedFeatures": ["merkle-chain", "entry-hash"],
        },
        {
            "controlId": "NIST-IA-2",
            "name": "Identification and Authentication",
            "description": "Authenticate agents before granting access",
            "requirements": [
                "DID-based authentication",
                "Identity verification via registry",
                "Session-bound identity tracking",
            ],
            "mappedFeatures": ["agent-did", "identity-registry"],
        },
        {
            "controlId": "NIST-SC-8",
            "name": "Transmission Confidentiality and Integrity",
            "description": "Protect audit data integrity during transmission and storage",
            "requirements": [
                "Hash-verified audit entries",
                "Chain continuity validation",
                "Canonical JSON for deterministic hashing",
            ],
            "mappedFeatures": ["merkle-chain", "compute-entry-hash"],
        },
    ]

    EU_AI_ACT_CONTROLS: list[dict[str, Any]] = [
        {
            "controlId": "EU-AI-9",
            "name": "Transparency",
            "description": "Provide clear information about AI agent capabilities and decisions",
            "requirements": [
                "Log all agent decisions with reasoning",
                "Provide human-readable policy explanations",
                "Trace decisions to specific policy rules",
            ],
            "mappedFeatures": ["audit-entry", "policy-evaluator", "matched-rule"],
        },
        {
            "controlId": "EU-AI-10",
            "name": "Accountability",
            "description": "Establish clear responsibility for AI agent actions",
            "requirements": [
                "DID-based agent identification in all logs",
                "Immutable audit trail",
                "Policy version tracking per decision",
            ],
            "mappedFeatures": ["agent-did", "merkle-chain", "policy-version"],
        },
        {
            "controlId": "EU-AI-14",
            "name": "Human Oversight",
            "description": "Enable human intervention in agent decisions",
            "requirements": [
                "Escalation policy action support",
                "Warn policy action for review triggers",
                "Audit trail for oversight review",
            ],
            "mappedFeatures": ["policy-escalate", "policy-warn", "audit-trail"],
        },
        {
            "controlId": "EU-AI-15",
            "name": "Accuracy and Robustness",
            "description": "Ensure agent governance is accurate and resilient",
            "requirements": [
                "Deterministic policy evaluation",
                "Chain integrity verification",
                "Consistent policy rule application",
            ],
            "mappedFeatures": ["policy-evaluator", "merkle-chain", "rule-priority"],
        },
    ]

    SOC2_CONTROLS: list[dict[str, Any]] = [
        {
            "controlId": "SOC2-CC6.1",
            "name": "Logical Access",
            "description": "Restrict logical access through policy-based authorization",
            "requirements": [
                "Policy-based access control for all agent actions",
                "Default-deny posture",
                "Regular policy review via audit trail",
            ],
            "mappedFeatures": ["policy-engine", "policy-defaults", "audit-trail"],
        },
        {
            "controlId": "SOC2-CC7.1",
            "name": "Detection and Monitoring",
            "description": "Detect and monitor agent activities through audit logging",
            "requirements": [
                "Comprehensive audit logging",
                "Chain integrity verification",
                "Anomaly detection via hash validation",
            ],
            "mappedFeatures": ["audit-entry", "merkle-chain", "entry-hash"],
        },
        {
            "controlId": "SOC2-CC8.1",
            "name": "Change Management",
            "description": "Track policy changes and their impact",
            "requirements": [
                "Policy version tracking in audit entries",
                "Change detection via audit chain",
                "Rollback capability through version history",
            ],
            "mappedFeatures": ["policy-version", "merkle-chain", "audit-trail"],
        },
    ]

    GDPR_CONTROLS: list[dict[str, Any]] = [
        {
            "controlId": "GDPR-5",
            "name": "Data Minimization",
            "description": "Collect only necessary data in governance operations",
            "requirements": [
                "Policy decisions capture only essential context",
                "Metadata fields are optional and minimal",
                "No personal data in policy evaluation context",
            ],
            "mappedFeatures": ["policy-evaluator", "audit-metadata", "condition-fields"],
        },
        {
            "controlId": "GDPR-25",
            "name": "Data Protection by Design",
            "description": "Build data protection into governance architecture",
            "requirements": [
                "Default-deny policy posture",
                "Hash-based audit integrity without PII",
                "DID-based pseudonymous identification",
            ],
            "mappedFeatures": ["policy-defaults", "merkle-chain", "agent-did"],
        },
        {
            "controlId": "GDPR-30",
            "name": "Records of Processing",
            "description": "Maintain records of all governance processing activities",
            "requirements": [
                "Complete audit trail of policy decisions",
                "Tamper-evident log chain",
                "Queryable audit entries with session and trace IDs",
            ],
            "mappedFeatures": ["audit-entry", "merkle-chain", "trace-id"],
        },
        {
            "controlId": "GDPR-32",
            "name": "Security of Processing",
            "description": "Ensure security of governance data processing",
            "requirements": [
                "Cryptographic hash verification of audit entries",
                "Chain integrity validation",
                "Secure policy evaluation",
            ],
            "mappedFeatures": ["merkle-chain", "entry-hash", "policy-evaluator"],
        },
    ]

    _FRAMEWORKS: dict[str, list[dict[str, Any]]] = {}

    def __init__(self) -> None:
        self._FRAMEWORKS = {
            "owasp": self.OWASP_CONTROLS,
            "nist": self.NIST_CONTROLS,
            "eu_ai_act": self.EU_AI_ACT_CONTROLS,
            "soc2": self.SOC2_CONTROLS,
            "gdpr": self.GDPR_CONTROLS,
        }

    def check_framework(
        self, framework: str, evidence: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        controls = self._FRAMEWORKS.get(framework.lower())
        if controls is None:
            raise ValueError(f"Unknown framework: {framework}. Available: {list(self._FRAMEWORKS.keys())}")

        evidence_features: set[str] = set()
        for e in evidence:
            for feat in e.get("mappedFeatures", []):
                evidence_features.add(feat)

        results: list[dict[str, Any]] = []
        for control in controls:
            required_features = set(control.get("mappedFeatures", []))
            covered = required_features & evidence_features
            results.append({
                "controlId": control["controlId"],
                "name": control["name"],
                "status": "compliant" if covered == required_features else "partial" if covered else "non-compliant",
                "coveredFeatures": sorted(covered),
                "missingFeatures": sorted(required_features - covered),
            })
        return results
