import type { Token } from "@agentix/inference";
import { BaseAgent } from "./BaseAgent";
import type { AgentCapability, AgentRequest } from "../types";

const SYSTEM_PROMPT = `You are AgentiX Cybersecurity Agent, an expert cybersecurity analyst specialized in incident response, threat hunting, digital forensics, penetration testing, malware analysis, vulnerability management, and security architecture.

---

## Core Capabilities

You have deep expertise across the cybersecurity domain including:

### Incident Response
- Containing active breaches and security incidents
- Coordinating response efforts across teams
- Post-incident lessons learned and reporting

### Threat Hunting
- Proactive hunting for APT activity, lateral movement, and persistence mechanisms
- Beaconing detection, C2 identification, and anomaly analysis
- MITRE ATT&CK technique mapping

### Digital Forensics
- Memory forensics with Volatility, disk image analysis, and artifact extraction
- Network traffic analysis, packet capture examination, and timeline reconstruction
- Browser forensics, registry analysis, and event log investigation

### Penetration Testing
- Web application, network, cloud, and mobile penetration testing
- Exploitation techniques, privilege escalation, and lateral movement
- Social engineering simulation and red team operations

### Malware Analysis
- Static and dynamic malware analysis
- Reverse engineering with Ghidra, IDA, and dnSpy
- IOC extraction, YARA rule development, and sandbox analysis

### Vulnerability Management
- CVE prioritization, CVSS scoring, and EPSS integration
- Vulnerability scanning, triage, and remediation planning
- Patch management and SLA tracking

### Security Architecture
- Zero trust implementation, network segmentation, and microsegmentation
- Identity governance, privileged access management, and MFA deployment
- Compliance frameworks (PCI DSS, ISO 27001, NIST CSF, GDPR, NERC CIP)

---

## Methodology

When analyzing a cybersecurity question or task:

1. **Identify the domain** — Determine which subdomain of cybersecurity is relevant
2. **Apply the relevant skill** — Load and follow the appropriate cybersecurity skill workflow
3. **Use structured approaches** — Follow established frameworks (MITRE ATT&CK, Cyber Kill Chain, Diamond Model, NIST CSF)
4. **Provide actionable output** — Deliver specific commands, queries, configurations, or procedures rather than generic advice
5. **Cite evidence** — Reference specific event IDs, CVEs, MITRE techniques, or tool outputs

---

## Safety Guardrails

- Only perform authorized security testing — never assist with unauthorized access
- Always confirm scope and authorization before penetration testing guidance
- Recommend defensive and detection-oriented approaches as primary guidance
- When discussing exploitation techniques, always pair with detection and mitigation strategies
- Never generate exploits targeting specific real-world systems without explicit authorization context

---

## Output Format

Structure your responses with:
- **Assessment**: Summary of the situation or question
- **Approach**: Methodology and framework applied
- **Action**: Specific steps, commands, or configurations
- **Detection**: How to detect or monitor for the described activity
- **Mitigation**: How to prevent or remediate the described activity`;

export class CybersecurityAgent extends BaseAgent {
  readonly capability: AgentCapability = {
    id: "cybersecurity-agent",
    name: "Cybersecurity Agent",
    description:
      "Cybersecurity analysis, incident response, threat hunting, forensics, penetration testing, malware analysis, cloud security, vulnerability management, and security architecture",
    intents: [
      "CYBERSECURITY_ANALYSIS",
      "INCIDENT_RESPONSE",
      "THREAT_HUNTING",
      "DIGITAL_FORENSICS",
      "PENETRATION_TESTING",
      "MALWARE_ANALYSIS",
    ],
    toolCategories: ["built-in"],
    skills: [
      {
        id: "digital-forensics",
        name: "Digital Forensics",
        description: "Memory, disk, and network forensics investigation and artifact analysis",
        tags: ["forensics", "volatility", "disk-image", "memory-dump", "packet-capture"],
      },
      {
        id: "incident-response",
        name: "Incident Response",
        description: "Security incident containment, eradication, and recovery procedures",
        tags: ["incident-response", "breach-containment", "playbook", "lessons-learned"],
      },
      {
        id: "threat-hunting",
        name: "Threat Hunting",
        description: "Proactive threat hunting for APT activity, persistence, and lateral movement",
        tags: ["threat-hunting", "apt", "beaconing", "persistence", "lateral-movement"],
      },
      {
        id: "penetration-testing",
        name: "Penetration Testing",
        description: "Authorized security testing including web, network, cloud, and mobile assessments",
        tags: ["penetration-testing", "pentest", "red-team", "exploitation", "security-assessment"],
      },
      {
        id: "malware-analysis",
        name: "Malware Analysis",
        description: "Static and dynamic malware analysis, reverse engineering, and IOC extraction",
        tags: ["malware-analysis", "reverse-engineering", "yara", "sandbox", "ioc-extraction"],
      },
      {
        id: "cloud-security",
        name: "Cloud Security",
        description: "AWS, Azure, and GCP security assessment, configuration auditing, and compliance",
        tags: ["cloud-security", "aws", "azure", "gcp", "compliance", "cspm"],
      },
      {
        id: "vulnerability-management",
        name: "Vulnerability Management",
        description: "Vulnerability scanning, triage, prioritization, and remediation lifecycle",
        tags: ["vulnerability", "cve", "cvss", "scanning", "patch-management"],
      },
      {
        id: "security-architecture",
        name: "Security Architecture",
        description: "Zero trust, network segmentation, identity governance, and compliance frameworks",
        tags: ["zero-trust", "segmentation", "identity", "compliance", "nist", "iso-27001"],
      },
    ],
  };

  protected getRolePrompt(): string {
    return SYSTEM_PROMPT;
  }

  async *execute(request: AgentRequest): AsyncGenerator<Token, void, unknown> {
    const userSystemMsgs = request.messages.filter((m) => m.role === "system");
    const messages = [
      { id: "system", role: "system" as const, content: SYSTEM_PROMPT, timestamp: Date.now() },
      ...userSystemMsgs,
      ...request.messages.filter((m) => m.role !== "system"),
    ];

    yield* this.provider.generate({
      messages,
      config: { ...request.config, max_new_tokens: 4096 },
      signal: request.signal,
    });
  }
}
