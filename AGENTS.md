# AGENTS.md — Agent Discovery File

This file follows the OpenAI/AAIF agent discovery standard. It describes the agents available in AgentiX and how to invoke them.

## Framework

**AgentiX** — Multi-domain agent orchestration platform with real tool execution, skill-based knowledge injection, and cross-domain collaboration.

## Agent Registry

### Domain Agents

| ID | Domain | Role | Skills |
|----|--------|------|--------|
| `code-agent` | CODE | Code generation, debugging, refactoring, execution, data analysis | code-generation, code-review, git-quality-gate, data-science-analysis |
| `document-agent` | DOCUMENT | Document parsing, analysis, summarization | document-analysis, summarization |
| `general-agent` | RESEARCH | General queries, planning, creative work | research, planning |
| `github-agent` | DEVOPS | GitHub API integration, repo analysis, CI/CD | github-analysis, automation |
| `battery-agent` | BATTERY | Battery testing procedures, cell validation | battery-testing, validation |
| `ecm-simulation-agent` | BATTERY | ECM simulation with chemistry-specific lookup tables | ecm-simulation |
| `maccor-agent` | BATTERY | Maccor test equipment scripting | maccor-scripting |
| `cell-module-inventory-agent` | BATTERY | Cell and module inventory management | inventory-management |
| `skill-manager-agent` | PLATFORM | Skill discovery, management, and injection | skill-management |
| `projection-agent` | BATTERY | Battery performance projection | projection-modeling |
| `summary-agent` | DOCUMENT | Content summarization | summarization |
| `browser-agent` | BROWSER | Web browser automation, navigation, form filling, scraping, testing | browser-automation, web-form-filling, web-scraping, web-navigation, web-testing |
| `cybersecurity-agent` | CYBERSECURITY | Cybersecurity analysis, incident response, threat hunting, forensics, penetration testing | digital-forensics, incident-response, threat-hunting, penetration-testing, malware-analysis, cloud-security, vulnerability-management, security-architecture

### Router Agent

| ID | Role | Function |
|----|------|----------|
| `router-agent` | Intent classification & routing | Analyzes user requests and routes to appropriate domain agent |

## 831 Skills Across 14 Domains

### Core Workflow (5 skills)
- `activation` — Gateway skill: determines which workflow skills apply before any agent responds
- `rationale` — Challenges whether work is worth doing; presents A/B/C/D options with recommendation
- `intent-discovery` — Gathers context through one-at-a-time questions; presents 2-3 approaches with trade-offs
- `reference-engine` — Finds proven references before building; routes to domain-appropriate sources
- `completion-gate` — Verifies output matches plan with fresh evidence; prohibits hedging

### Code (12 skills)
- `sparc-methodology` — Specification, Pseudocode, Architecture, Refinement, Completion workflow
- `pair-programming` — Collaborative coding patterns
- `security-audit` — Security vulnerability assessment
- `tdd-workflow` — Test-driven development
- `refactoring-patterns` — Code refactoring best practices
- `error-handling` — Error handling patterns
- `e2e-testing` — End-to-end testing strategies
- `coding-standards` — Coding standards enforcement
- `code-review` — Code review best practices
- `ai-regression-testing` — AI-powered regression testing
- `adr-writing` — Architecture Decision Records
- `sdlc-workflow` — Software Development Lifecycle

### Security (754 skills)
- `acquiring-disk-image-with-dd-and-dcfldd` — Disk image acquisition using dd and dcfldd for forensic preservation
- `analyzing-active-directory-acl-abuse` — Active Directory ACL abuse analysis for privilege escalation detection
- `analyzing-android-malware-with-apktool` — Android APK decompilation and malware analysis with apktool
- `analyzing-api-gateway-access-logs` — API gateway log analysis for security anomalies
- `analyzing-apt-group-with-mitre-navigator` — APT group behavior mapping with MITRE Navigator
- `analyzing-azure-activity-logs-for-threats` — Azure activity log threat analysis
- `analyzing-bootkit-and-rootkit-samples` — Bootkit and rootkit sample analysis
- `analyzing-browser-forensics-with-hindsight` — Browser forensic artifact analysis with Hindsight
- `analyzing-campaign-attribution-evidence` — Threat campaign attribution evidence analysis
- `analyzing-certificate-transparency-for-phishing` — Certificate Transparency log analysis for phishing detection
- `analyzing-cloud-storage-access-patterns` — Cloud storage access pattern anomaly detection
- `analyzing-cobalt-strike-beacon-configuration` — Cobalt Strike beacon config extraction and analysis
- `analyzing-cobaltstrike-malleable-c2-profiles` — Cobalt Strike malleable C2 profile analysis
- `analyzing-command-and-control-communication` — C2 communication pattern analysis
- `analyzing-cyber-kill-chain` — Cyber Kill Chain phase analysis for incident reconstruction
- `analyzing-disk-image-with-autopsy` — Disk image forensic analysis with Autopsy
- `analyzing-dns-logs-for-exfiltration` — DNS log analysis for data exfiltration detection
- `analyzing-docker-container-forensics` — Docker container forensic analysis
- `analyzing-email-headers-for-phishing-investigation` — Email header analysis for phishing investigation
- `analyzing-ethereum-smart-contract-vulnerabilities` — Ethereum smart contract vulnerability analysis
- `analyzing-golang-malware-with-ghidra` — Golang malware reverse engineering with Ghidra
- `analyzing-heap-spray-exploitation` — Heap spray exploitation technique analysis
- `analyzing-indicators-of-compromise` — IOC analysis and correlation
- `analyzing-ios-app-security-with-objection` — iOS app security assessment with Objection
- `analyzing-kubernetes-audit-logs` — Kubernetes audit log security analysis
- `analyzing-linux-audit-logs-for-intrusion` — Linux audit log intrusion detection
- `analyzing-linux-elf-malware` — Linux ELF malware analysis
- `analyzing-linux-kernel-rootkits` — Linux kernel rootkit detection and analysis
- `analyzing-linux-system-artifacts` — Linux system forensic artifact analysis
- `analyzing-lnk-file-and-jump-list-artifacts` — LNK file and Jump List artifact analysis
- `analyzing-macro-malware-in-office-documents` — Office document macro malware analysis
- `analyzing-malicious-pdf-with-peepdf` — Malicious PDF analysis with peepdf
- `analyzing-malicious-url-with-urlscan` — Malicious URL analysis with urlscan.io
- `analyzing-malware-behavior-with-cuckoo-sandbox` — Malware behavioral analysis with Cuckoo Sandbox
- `analyzing-malware-family-relationships-with-malpedia` — Malware family relationship mapping with Malpedia
- `analyzing-malware-persistence-with-autoruns` — Malware persistence mechanism analysis with Autoruns
- `analyzing-malware-sandbox-evasion-techniques` — Malware sandbox evasion technique detection
- `analyzing-memory-dumps-with-volatility` — Memory dump forensic analysis with Volatility
- `analyzing-memory-forensics-with-lime-and-volatility` — Linux memory forensics with LiME and Volatility
- `analyzing-mft-for-deleted-file-recovery` — MFT analysis for deleted file recovery
- `analyzing-network-covert-channels-in-malware` — Network covert channel detection in malware
- `analyzing-network-flow-data-with-netflow` — NetFlow data analysis for security monitoring
- `analyzing-network-packets-with-scapy` — Network packet analysis with Scapy
- `analyzing-network-traffic-for-incidents` — Network traffic analysis for incident detection
- `analyzing-network-traffic-of-malware` — Malware network traffic analysis
- `analyzing-network-traffic-with-wireshark` — Network traffic analysis with Wireshark
- `analyzing-office365-audit-logs-for-compromise` — Office 365 audit log compromise analysis
- `analyzing-outlook-pst-for-email-forensics` — Outlook PST email forensic analysis
- `analyzing-packed-malware-with-upx-unpacker` — Packed malware unpacking with UPX
- `analyzing-pdf-malware-with-pdfid` — PDF malware detection with pdfid
- `analyzing-persistence-mechanisms-in-linux` — Linux persistence mechanism analysis
- `analyzing-powershell-empire-artifacts` — PowerShell Empire artifact analysis
- `analyzing-powershell-script-block-logging` — PowerShell script block log analysis
- `analyzing-prefetch-files-for-execution-history` — Windows Prefetch file execution history analysis
- `analyzing-ransomware-encryption-mechanisms` — Ransomware encryption mechanism analysis
- `analyzing-ransomware-leak-site-intelligence` — Ransomware leak site intelligence gathering
- `analyzing-ransomware-network-indicators` — Ransomware network indicator analysis
- `analyzing-ransomware-payment-wallets` — Ransomware payment wallet tracing
- `analyzing-sbom-for-supply-chain-vulnerabilities` — SBOM supply chain vulnerability analysis
- `analyzing-security-logs-with-splunk` — Security log analysis with Splunk
- `analyzing-slack-space-and-file-system-artifacts` — Slack space and filesystem artifact analysis
- `analyzing-supply-chain-malware-artifacts` — Supply chain malware artifact analysis
- `analyzing-threat-actor-ttps-with-mitre-attack` — Threat actor TTP mapping with MITRE ATT&CK
- `analyzing-threat-actor-ttps-with-mitre-navigator` — Threat actor TTP visualization with MITRE Navigator
- `analyzing-threat-intelligence-feeds` — Threat intelligence feed analysis and correlation
- `analyzing-threat-landscape-with-misp` — Threat landscape analysis with MISP
- `analyzing-tls-certificate-transparency-logs` — TLS Certificate Transparency log analysis
- `analyzing-typosquatting-domains-with-dnstwist` — Typosquatting domain detection with dnstwist
- `analyzing-uefi-bootkit-persistence` — UEFI bootkit persistence mechanism analysis
- `analyzing-usb-device-connection-history` — USB device connection history forensic analysis
- `analyzing-web-server-logs-for-intrusion` — Web server log intrusion detection
- `analyzing-windows-amcache-artifacts` — Windows Amcache artifact analysis
- `analyzing-windows-event-logs-in-splunk` — Windows event log analysis in Splunk
- `analyzing-windows-lnk-files-for-artifacts` — Windows LNK file forensic analysis
- `analyzing-windows-prefetch-with-python` — Windows Prefetch analysis with Python
- `analyzing-windows-registry-for-artifacts` — Windows Registry forensic artifact analysis
- `analyzing-windows-shellbag-artifacts` — Windows Shellbag artifact analysis
- `auditing-aws-s3-bucket-permissions` — AWS S3 bucket permission auditing
- `auditing-azure-active-directory-configuration` — Azure AD configuration security auditing
- `auditing-cloud-with-cis-benchmarks` — Cloud CIS benchmark compliance auditing
- `auditing-gcp-iam-permissions` — GCP IAM permission auditing
- `auditing-kubernetes-cluster-rbac` — Kubernetes RBAC auditing
- `auditing-terraform-infrastructure-for-security` — Terraform infrastructure security auditing
- `auditing-tls-certificate-transparency-logs` — TLS certificate transparency log auditing
- `automating-ioc-enrichment` — Automated IOC enrichment pipeline
- `building-adversary-infrastructure-tracking-system` — Adversary infrastructure tracking system
- `building-attack-pattern-library-from-cti-reports` — Attack pattern library from CTI reports
- `building-automated-malware-submission-pipeline` — Automated malware submission pipeline
- `building-c2-infrastructure-with-sliver-framework` — C2 infrastructure with Sliver framework
- `building-cloud-siem-with-sentinel` — Cloud SIEM with Azure Sentinel
- `building-detection-rules-with-sigma` — Detection rule development with Sigma
- `building-detection-rule-with-splunk-spl` — Detection rule development with Splunk SPL
- `building-devsecops-pipeline-with-gitlab-ci` — DevSecOps pipeline with GitLab CI
- `building-identity-federation-with-saml-azure-ad` — Identity federation with SAML and Azure AD
- `building-identity-governance-lifecycle-process` — Identity governance lifecycle process
- `building-incident-response-dashboard` — Incident response dashboard
- `building-incident-response-playbook` — Incident response playbook
- `building-incident-timeline-with-timesketch` — Incident timeline with Timesketch
- `building-ioc-defanging-and-sharing-pipeline` — IOC defanging and sharing pipeline
- `building-ioc-enrichment-pipeline-with-opencti` — IOC enrichment pipeline with OpenCTI
- `claims-auth` — Claims-based authentication
- `vulnerability-assessment` — Security vulnerability assessment
- `security-scan` — Automated security scanning
- `input-sanitization` — Input validation and sanitization
- `dependency-audit` — Dependency vulnerability auditing
- `auth-patterns` — Authentication patterns
- `api-security` — API security best practices
- `building-malware-incident-communication-template` — Malware incident communication template building
- `building-patch-tuesday-response-process` — Patch Tuesday response process development
- `building-phishing-reporting-button-workflow` — Phishing reporting button workflow creation
- `building-ransomware-playbook-with-cisa-framework` — Ransomware playbook with CISA framework
- `building-red-team-c2-infrastructure-with-havoc` — Red team C2 infrastructure with Havoc framework
- `building-role-mining-for-rbac-optimization` — Role mining for RBAC optimization
- `building-soc-escalation-matrix` — SOC escalation matrix development
- `building-soc-metrics-and-kpi-tracking` — SOC metrics and KPI tracking system
- `building-soc-playbook-for-ransomware` — SOC ransomware playbook
- `building-threat-actor-profile-from-osint` — Threat actor profiling from OSINT sources
- `building-threat-feed-aggregation-with-misp` — Threat feed aggregation with MISP
- `building-threat-hunt-hypothesis-framework` — Threat hunt hypothesis framework
- `building-threat-intelligence-enrichment-in-splunk` — Threat intelligence enrichment in Splunk
- `building-threat-intelligence-feed-integration` — Threat intelligence feed integration
- `building-threat-intelligence-platform` — Threat intelligence platform building
- `building-vulnerability-aging-and-sla-tracking` — Vulnerability aging and SLA tracking
- `building-vulnerability-dashboard-with-defectdojo` — Vulnerability dashboard with DefectDojo
- `building-vulnerability-exception-tracking-system` — Vulnerability exception tracking system
- `building-vulnerability-scanning-workflow` — Vulnerability scanning workflow
- `bypassing-authentication-with-forced-browsing` — Authentication bypass via forced browsing
- `collecting-indicators-of-compromise` — IOC collection and gathering
- `collecting-open-source-intelligence` — Open source intelligence collection
- `collecting-threat-intelligence-with-misp` — Threat intelligence collection with MISP
- `collecting-volatile-evidence-from-compromised-host` — Volatile evidence collection from compromised hosts
- `conducting-api-security-testing` — API security testing procedures
- `conducting-cloud-incident-response` — Cloud incident response execution
- `conducting-cloud-penetration-testing` — Cloud penetration testing
- `conducting-domain-persistence-with-dcsync` — Domain persistence via DCSync
- `conducting-external-reconnaissance-with-osint` — External reconnaissance with OSINT
- `conducting-full-scope-red-team-engagement` — Full scope red team engagement
- `conducting-internal-network-penetration-test` — Internal network penetration testing
- `conducting-internal-reconnaissance-with-bloodhound-ce` — Internal reconnaissance with BloodHound CE
- `conducting-malware-incident-response` — Malware incident response execution
- `conducting-man-in-the-middle-attack-simulation` — MITM attack simulation
- `conducting-memory-forensics-with-volatility` — Memory forensics execution with Volatility
- `conducting-mobile-app-penetration-test` — Mobile application penetration testing
- `conducting-network-penetration-test` — Network penetration testing
- `conducting-pass-the-ticket-attack` — Pass-the-ticket attack execution
- `conducting-phishing-incident-response` — Phishing incident response execution
- `conducting-post-incident-lessons-learned` — Post-incident lessons learned review
- `conducting-social-engineering-penetration-test` — Social engineering penetration testing
- `conducting-social-engineering-pretext-call` — Social engineering pretext call
- `conducting-spearphishing-simulation-campaign` — Spearphishing simulation campaign
- `conducting-wireless-network-penetration-test` — Wireless network penetration testing
- `configuring-active-directory-tiered-model` — Active Directory tiered model configuration
- `configuring-aws-verified-access-for-ztna` — AWS Verified Access for zero trust
- `configuring-certificate-authority-with-openssl` — Certificate authority setup with OpenSSL
- `configuring-host-based-intrusion-detection` — Host-based intrusion detection configuration
- `configuring-hsm-for-key-storage` — HSM configuration for key storage
- `configuring-identity-aware-proxy-with-google-iap` — Identity Aware Proxy with Google IAP
- `configuring-ldap-security-hardening` — LDAP security hardening
- `configuring-microsegmentation-for-zero-trust` — Microsegmentation for zero trust
- `configuring-multi-factor-authentication-with-duo` — MFA configuration with Duo
- `configuring-network-segmentation-with-vlans` — Network segmentation with VLANs
- `configuring-oauth2-authorization-flow` — OAuth2 authorization flow configuration
- `configuring-pfsense-firewall-rules` — pfSense firewall rule configuration
- `configuring-snort-ids-for-intrusion-detection` — Snort IDS configuration
- `configuring-suricata-for-network-monitoring` — Suricata network monitoring configuration
- `configuring-tls-1-3-for-secure-communications` — TLS 1.3 configuration for secure comms
- `configuring-windows-defender-advanced-settings` — Windows Defender advanced settings
- `configuring-windows-event-logging-for-detection` — Windows event logging for detection
- `configuring-zscaler-private-access-for-ztna` — Zscaler Private Access for zero trust
- `containing-active-breach` — Active breach containment procedures
- `correlating-security-events-in-qradar` — Security event correlation in QRadar
- `correlating-threat-campaigns` — Threat campaign correlation analysis
- `deobfuscating-javascript-malware` — JavaScript malware deobfuscation
- `deobfuscating-powershell-obfuscated-malware` — PowerShell malware deobfuscation
- `deploying-active-directory-honeytokens` — Active Directory honeytoken deployment
- `deploying-cloudflare-access-for-zero-trust` — Cloudflare Access for zero trust
- `deploying-decoy-files-for-ransomware-detection` — Decoy files for ransomware detection
- `deploying-edr-agent-with-crowdstrike` — EDR agent deployment with CrowdStrike
- `deploying-osquery-for-endpoint-monitoring` — osquery endpoint monitoring deployment
- `deploying-palo-alto-prisma-access-zero-trust` — Prisma Access zero trust deployment
- `deploying-ransomware-canary-files` — Ransomware canary file deployment
- `deploying-software-defined-perimeter` — Software-defined perimeter deployment
- `deploying-tailscale-for-zero-trust-vpn` — Tailscale zero trust VPN deployment
- `detecting-ai-model-prompt-injection-attacks` — AI model prompt injection detection
- `detecting-anomalies-in-industrial-control-systems` — ICS anomaly detection
- `detecting-anomalous-authentication-patterns` — Anomalous authentication pattern detection
- `detecting-api-enumeration-attacks` — API enumeration attack detection
- `detecting-arp-poisoning-in-network-traffic` — ARP poisoning detection in network traffic
- `detecting-attacks-on-historian-servers` — Historian server attack detection
- `detecting-attacks-on-scada-systems` — SCADA system attack detection
- `detecting-aws-cloudtrail-anomalies` — AWS CloudTrail anomaly detection
- `detecting-aws-credential-exposure-with-trufflehog` — AWS credential exposure detection with Trufflehog
- `detecting-aws-guardduty-findings-automation` — AWS GuardDuty findings automation
- `detecting-aws-iam-privilege-escalation` — AWS IAM privilege escalation detection
- `detecting-azure-lateral-movement` — Azure lateral movement detection
- `detecting-azure-service-principal-abuse` — Azure service principal abuse detection
- `detecting-azure-storage-account-misconfigurations` — Azure storage misconfiguration detection
- `detecting-beaconing-patterns-with-zeek` — Beaconing pattern detection with Zeek
- `detecting-bluetooth-low-energy-attacks` — Bluetooth Low Energy attack detection
- `detecting-broken-object-property-level-authorization` — Broken object property level authorization detection
- `detecting-business-email-compromise` — Business email compromise detection
- `detecting-business-email-compromise-with-ai` — AI-powered BEC detection
- `detecting-cloud-threats-with-guardduty` — Cloud threat detection with GuardDuty
- `detecting-command-and-control-over-dns` — C2 over DNS detection
- `detecting-compromised-cloud-credentials` — Compromised cloud credential detection
- `detecting-container-drift-at-runtime` — Container runtime drift detection
- `detecting-container-escape-attempts` — Container escape attempt detection
- `detecting-container-escape-with-falco-rules` — Detect container escape attempts in real-time using Falco runtime security
- `detecting-credential-dumping-techniques` — Detect LSASS credential dumping, SAM database extraction, and NTDS.dit
- `detecting-cryptomining-in-cloud` — Detect and respond to unauthorized cryptomining in cloud environments
- `detecting-dcsync-attack-in-active-directory` — Detect DCSync attacks abusing Active Directory replication
- `detecting-deepfake-audio-in-vishing-attacks` — Detect AI-generated deepfake audio used in voice phishing (vishing)
- `detecting-dll-sideloading-attacks` — Detect DLL side-loading attacks with malicious DLLs
- `detecting-dnp3-protocol-anomalies` — Detect anomalies in DNP3 (Distributed Network Protocol 3) communications
- `detecting-dns-exfiltration-with-dns-query-analysis` — Detect data exfiltration through DNS tunneling by analyzing query entropy
- `detecting-email-account-compromise` — Detect compromised O365 and Google Workspace email accounts
- `detecting-email-forwarding-rules-attack` — Detect malicious email forwarding rules created by adversaries
- `detecting-evasion-techniques-in-endpoint-logs` — Detect defense evasion techniques used by adversaries in endpoint logs
- `detecting-exfiltration-over-dns-with-zeek` — Detect DNS-based data exfiltration by analyzing Zeek dns.log for high-entropy
- `detecting-fileless-attacks-on-endpoints` — Detect fileless malware and in-memory attacks on endpoints
- `detecting-fileless-malware-techniques` — Detect and analyze fileless malware operating entirely in memory
- `detecting-golden-ticket-attacks-in-kerberos-logs` — Detect Golden Ticket attacks by analyzing Kerberos logs
- `detecting-golden-ticket-forgery` — Detect Kerberos Golden Ticket forgery by analyzing Windows Event ID 4769
- `detecting-insider-data-exfiltration-via-dlp` — Detect insider data exfiltration by analyzing DLP policy violations
- `detecting-insider-threat-behaviors` — Detect insider threat behavioral indicators including unusual data access
- `detecting-insider-threat-with-ueba` — Implement User and Entity Behavior Analytics using Elasticsearch/OpenSearch
- `detecting-kerberoasting-attacks` — Detect Kerberoasting attacks by monitoring for anomalous Kerberos TGS requests
- `detecting-lateral-movement-in-network` — Identify lateral movement techniques in enterprise networks
- `detecting-lateral-movement-with-splunk` — Detect adversary lateral movement across networks using Splunk SPL queries
- `detecting-lateral-movement-with-zeek` — Detect lateral movement in network traffic using Zeek
- `detecting-living-off-the-land-attacks` — Detect abuse of legitimate Windows binaries (LOLBins)
- `detecting-living-off-the-land-with-lolbas` — Detect Living Off the Land Binaries (LOLBins/LOLBAS) abuse
- `detecting-malicious-scheduled-tasks-with-sysmon` — Detect malicious scheduled task creation using Sysmon
- `detecting-mimikatz-execution-patterns` — Detect Mimikatz execution through command-line patterns and LSASS access
- `detecting-misconfigured-azure-storage` — Detect misconfigured Azure Storage accounts including publicly accessible
- `detecting-mobile-malware-behavior` — Detect and analyze malicious behavior in mobile applications
- `detecting-modbus-command-injection-attacks` — Detect command injection attacks against Modbus TCP/RTU protocol
- `detecting-modbus-protocol-anomalies` — Detect anomalies in Modbus/TCP and Modbus RTU communications
- `detecting-network-anomalies-with-zeek` — Deploy and configure Zeek network security monitor
- `detecting-network-scanning-with-ids-signatures` — Detect network reconnaissance and port scanning using Suricata and Snort
- `detecting-ntlm-relay-with-event-correlation` — Detect NTLM relay attacks through Windows Security Event correlation
- `detecting-oauth-token-theft` — Detect and respond to OAuth token theft and replay attacks in cloud
- `detecting-pass-the-hash-attacks` — Detect Pass-the-Hash attacks by analyzing NTLM authentication patterns
- `detecting-pass-the-ticket-attacks` — Detect Kerberos Pass-the-Ticket (PtT) attacks by analyzing Windows Event
- `detecting-port-scanning-with-fail2ban` — Configure Fail2ban with custom filters to detect port scanning
- `detecting-privilege-escalation-attempts` — Detect privilege escalation attempts including token manipulation and UAC bypass
- `detecting-privilege-escalation-in-kubernetes-pods` — Detect and prevent privilege escalation in Kubernetes pods
- `detecting-process-hollowing-technique` — Detect process hollowing (T1055.012) by analyzing memory-mapped sections
- `detecting-process-injection-techniques` — Detect and analyze process injection techniques used by malware
- `detecting-qr-code-phishing-with-email-security` — Detect and prevent QR code phishing (quishing) attacks
- `detecting-ransomware-encryption-behavior` — Detect ransomware encryption activity using entropy analysis
- `detecting-ransomware-precursors-in-network` — Detect early-stage ransomware indicators in network traffic
- `detecting-rdp-brute-force-attacks` — Detect RDP brute force attacks by analyzing Windows Security Event Logs
- `detecting-rootkit-activity` — Detect rootkit presence on compromised systems
- `detecting-s3-data-exfiltration-attempts` — Detect data exfiltration attempts from AWS S3 buckets
- `detecting-serverless-function-injection` — Detect and prevent code injection attacks targeting serverless functions
- `detecting-service-account-abuse` — Detect abuse of service accounts through anomalous interactive logons
- `detecting-shadow-api-endpoints` — Discover and inventory shadow API endpoints operating outside documentation
- `detecting-shadow-it-cloud-usage` — Detect unauthorized SaaS and cloud service usage (shadow IT)
- `detecting-spearphishing-with-email-gateway` — Detect spearphishing targeting specific individuals
- `detecting-sql-injection-via-waf-logs` — Analyze WAF logs to detect SQL injection attempts
- `detecting-stuxnet-style-attacks` — Detect sophisticated cyber-physical attacks on ICS/SCADA
- `detecting-supply-chain-attacks-in-ci-cd` — Scan CI/CD pipeline configurations for supply chain attacks
- `detecting-suspicious-oauth-application-consent` — Detect risky OAuth application consent grants in Azure AD
- `detecting-suspicious-powershell-execution` — Detect suspicious PowerShell execution patterns
- `detecting-t1003-credential-dumping-with-edr` — Detect OS credential dumping techniques targeting LSASS memory
- `detecting-t1055-process-injection-with-sysmon` — Detect process injection techniques (T1055) with Sysmon
- `detecting-t1548-abuse-elevation-control-mechanism` — Detect abuse of elevation control mechanisms including UAC bypass
- `detecting-typosquatting-packages-in-npm-pypi` — Detect typosquatting attacks in npm and PyPI package registries
- `detecting-wmi-persistence` — Detect WMI event subscription persistence by analyzing Sysmon events
- `eradicating-malware-from-infected-systems` — Systematically remove malware, backdoors, and attacker persistence
- `evaluating-threat-intelligence-platforms` — Evaluate and select Threat Intelligence Platform (TIP) products
- `executing-active-directory-attack-simulation` — Execute authorized attack simulations against Active Directory
- `executing-phishing-simulation-campaign` — Execute authorized phishing simulation campaigns
- `executing-red-team-engagement-planning` — Red team engagement planning defining scope and objectives
- `executing-red-team-exercise` — Execute comprehensive red team exercises simulating real-world adversaries
- `exploiting-active-directory-certificate-services-esc1` — Exploit misconfigured AD CS ESC1 vulnerabilities
- `exploiting-active-directory-with-bloodhound` — Graph-based Active Directory reconnaissance with BloodHound
- `exploiting-api-injection-vulnerabilities` — Test APIs for injection vulnerabilities including SQL and NoSQL
- `exploiting-bgp-hijacking-vulnerabilities` — Analyze and simulate BGP hijacking scenarios in authorized labs
- `exploiting-broken-function-level-authorization` — Test APIs for Broken Function Level Authorization (BFLA)
- `exploiting-broken-link-hijacking` — Discover and exploit broken link hijacking vulnerabilities
- `exploiting-constrained-delegation-abuse` — Exploit Kerberos Constrained Delegation misconfigurations in AD
- `exploiting-deeplink-vulnerabilities` — Test and exploit deep link (URL scheme and App Link) vulnerabilities
- `exploiting-excessive-data-exposure-in-api` — Test APIs for excessive data exposure
- `exploiting-http-request-smuggling` — Detect and exploit HTTP request smuggling vulnerabilities
- `exploiting-idor-vulnerabilities` — Identify and exploit Insecure Direct Object Reference vulnerabilities
- `exploiting-insecure-data-storage-in-mobile` — Identify and exploit insecure local data storage in mobile apps
- `exploiting-insecure-deserialization` — Identify and exploit insecure deserialization vulnerabilities
- `exploiting-ipv6-vulnerabilities` — Identify and exploit IPv6-specific vulnerabilities including SLAAC
- `exploiting-jwt-algorithm-confusion-attack` — Exploit JWT algorithm confusion vulnerabilities
- `exploiting-kerberoasting-with-impacket` — Perform Kerberoasting attacks using Impacket's GetUserSPNs
- `exploiting-mass-assignment-in-rest-apis` — Discover and exploit mass assignment vulnerabilities in REST APIs
- `exploiting-ms17-010-eternalblue-vulnerability` — Exploit MS17-010 (EternalBlue) critical SMBv1 vulnerability
- `exploiting-nopac-cve-2021-42278-42287` — Exploit the noPac vulnerability chain (CVE-2021-42278/42287)
- `exploiting-nosql-injection-vulnerabilities` — Detect and exploit NoSQL injection in MongoDB, CouchDB
- `exploiting-oauth-misconfiguration` — Identify and exploit OAuth 2.0 and OIDC misconfigurations
- `exploiting-prototype-pollution-in-javascript` — Detect and exploit JavaScript prototype pollution vulnerabilities
- `exploiting-race-condition-vulnerabilities` — Detect and exploit race condition vulnerabilities in web apps
- `exploiting-server-side-request-forgery` — Identify and exploit SSRF vulnerabilities
- `exploiting-smb-vulnerabilities-with-metasploit` — Identify and exploit SMB protocol vulnerabilities using Metasploit
- `exploiting-sql-injection-vulnerabilities` — Identify and exploit SQL injection vulnerabilities in web applications
- `exploiting-sql-injection-with-sqlmap` — Detect and exploit SQL injection vulnerabilities using sqlmap
- `exploiting-template-injection-vulnerabilities` — Detect and exploit Server-Side Template Injection (SSTI)
- `exploiting-type-juggling-vulnerabilities` — Exploit PHP type juggling vulnerabilities from loose comparison
- `exploiting-vulnerabilities-with-metasploit-framework` — Exploit vulnerabilities using the Metasploit Framework
- `exploiting-websocket-vulnerabilities` — Test WebSocket implementations for authentication bypass and XSS
- `exploiting-zerologon-vulnerability-cve-2020-1472` — Exploit the Zerologon vulnerability (CVE-2020-1472) in Netlogon Remote
- `extracting-browser-history-artifacts` — Extract and analyze browser history, cookies, cache, downloads, and bookmarks
- `extracting-config-from-agent-tesla-rat` — Extract embedded configuration from Agent Tesla RAT samples
- `extracting-credentials-from-memory-dump` — Extract cached credentials, password hashes, Kerberos tickets from memory
- `extracting-iocs-from-malware-samples` — Extract indicators of compromise (IOCs) from malware samples
- `extracting-memory-artifacts-with-rekall` — Analyze memory dumps using Rekall memory forensics framework
- `extracting-windows-event-logs-artifacts` — Extract, parse, and analyze Windows Event Logs (EVTX)
- `generating-threat-intelligence-reports` — Generate structured cyber threat intelligence reports
- `hardening-docker-containers-for-production` — Harden Docker containers for production security
- `hardening-docker-daemon-configuration` — Harden Docker daemon by configuring daemon.json security settings
- `hardening-linux-endpoint-with-cis-benchmark` — Harden Linux endpoints using CIS Benchmark recommendations
- `hardening-windows-endpoint-with-cis-benchmark` — Harden Windows endpoints using CIS Benchmark
- `hunting-advanced-persistent-threats` — Proactively hunt for APT activity within enterprise networks
- `hunting-credential-stuffing-attacks` — Detect credential stuffing attacks by analyzing authentication logs
- `hunting-for-anomalous-powershell-execution` — Hunt for malicious PowerShell by analyzing Script Block Logging
- `hunting-for-beaconing-with-frequency-analysis` — Identify C2 beaconing patterns using frequency analysis
- `hunting-for-cobalt-strike-beacons` — Detect Cobalt Strike beacon activity using TLS certificate indicators
- `hunting-for-command-and-control-beaconing` — Detect C2 beaconing using frequency analysis and statistical methods
- `hunting-for-data-exfiltration-indicators` — Hunt for data exfiltration through network traffic analysis
- `hunting-for-data-staging-before-exfiltration` — Detect data staging activity before exfiltration
- `hunting-for-dcom-lateral-movement` — Hunt for DCOM-based lateral movement by detecting abuse of COM objects
- `hunting-for-dcsync-attacks` — Detect DCSync attacks by analyzing Windows Event ID 4662
- `hunting-for-defense-evasion-via-timestomping` — Detect NTFS timestamp manipulation (T1070.006)
- `hunting-for-dns-based-persistence` — Hunt for DNS-based persistence including DNS hijacking and dangling CNAME
- `hunting-for-dns-tunneling-with-zeek` — Detect DNS tunneling and data exfiltration via Zeek dns.log analysis
- `hunting-for-domain-fronting-c2-traffic` — Detect domain fronting C2 by analyzing SNI vs HTTP Host header mismatches
- `hunting-for-lateral-movement-via-wmi` — Detect WMI-based lateral movement via Windows Event analysis
- `hunting-for-living-off-the-cloud-techniques` — Hunt for abuse of legitimate cloud services for C2 and data staging
- `hunting-for-living-off-the-land-binaries` — Proactively hunt for adversary abuse of legitimate system binaries (LOLBins)
- `hunting-for-lolbins-execution-in-endpoint-logs` — Hunt for LOLBins abuse by analyzing endpoint logs
- `hunting-for-ntlm-relay-attacks` — Detect NTLM relay attacks by analyzing Windows Event 4624 logon types
- `hunting-for-persistence-mechanisms-in-windows` — Systematically hunt for persistence mechanisms across Windows
- `hunting-for-persistence-via-wmi-subscriptions` — Hunt for persistence through WMI event subscriptions
- `hunting-for-process-injection-techniques` — Detect process injection techniques (T1055) including CreateRemoteThread
- `hunting-for-registry-persistence-mechanisms` — Hunt for registry-based persistence including Run keys and Winlogon
- `hunting-for-registry-run-key-persistence` — Detect T1547.001 registry Run key persistence
- `hunting-for-scheduled-task-persistence` — Hunt for persistence via Windows Scheduled Tasks
- `hunting-for-shadow-copy-deletion` — Hunt for Volume Shadow Copy deletion indicating ransomware activity
- `hunting-for-spearphishing-indicators` — Hunt for spearphishing indicators across email and endpoint logs
- `hunting-for-startup-folder-persistence` — Detect T1547.001 startup folder persistence
- `hunting-for-supply-chain-compromise` — Hunt for supply chain compromise indicators
- `hunting-for-suspicious-scheduled-tasks` — Hunt for adversary persistence via suspicious scheduled tasks
- `hunting-for-t1098-account-manipulation` — Hunt for T1098 account manipulation including shadow admin creation
- `hunting-for-unusual-network-connections` — Hunt for unusual outbound network connections
- `hunting-for-unusual-service-installations` — Detect suspicious Windows service installations (T1543.003)
- `hunting-for-webshell-activity` — Hunt for web shell deployments on internet-facing servers
- `implementing-aes-encryption-for-data-at-rest` — AES symmetric block cipher for data-at-rest encryption
- `implementing-alert-fatigue-reduction` — Reduce SOC alert fatigue by tuning detection rules and prioritization
- `implementing-anti-phishing-training-program` — Security awareness training as the human layer of phishing defense
- `implementing-anti-ransomware-group-policy` — Configure Windows GPO to prevent ransomware execution and lateral movement
- `implementing-api-abuse-detection-with-rate-limiting` — API abuse detection using token bucket and sliding window algorithms
- `implementing-api-gateway-security-controls` — Security controls at the API gateway layer including auth and rate limiting
- `implementing-api-key-security-controls` — Secure API key generation, storage, rotation, and revocation
- `implementing-api-rate-limiting-and-throttling` — API rate limiting and throttling using token bucket and sliding window
- `implementing-api-schema-validation-security` — API schema validation using OpenAPI specifications and JSON Schema
- `implementing-api-security-posture-management` — Continuous API Security Posture Management for discovery and classification
- `implementing-api-security-testing-with-42crunch` — Comprehensive API security testing using 42Crunch platform
- `implementing-api-threat-protection-with-apigee` — API threat protection using Google Apigee policies
- `implementing-application-whitelisting-with-applocker` — Application whitelisting using Windows AppLocker
- `implementing-aqua-security-for-container-scanning` — Aqua Security Trivy scanner for container vulnerability detection
- `implementing-attack-path-analysis-with-xm-cyber` — XM Cyber continuous exposure management for attack path mapping
- `implementing-attack-surface-management` — External attack surface management using Shodan, Censys, and Expanse
- `implementing-aws-config-rules-for-compliance` — AWS Config rules for continuous compliance monitoring
- `implementing-aws-iam-permission-boundaries` — IAM permission boundaries for delegated role creation in AWS
- `implementing-aws-macie-for-data-classification` — Amazon Macie for automatic data discovery and classification
- `implementing-aws-nitro-enclave-security` — AWS Nitro Enclave-based confidential computing environments
- `implementing-aws-security-hub` — AWS Security Hub as centralized cloud security posture management
- `implementing-aws-security-hub-compliance` — AWS Security Hub for aggregating security findings across accounts
- `implementing-azure-ad-privileged-identity-management` — Entra Privileged Identity Management for just-in-time access
- `implementing-azure-defender-for-cloud` — Microsoft Defender for Cloud for CSPM and workload protection
- `implementing-beyondcorp-zero-trust-access-model` — Google BeyondCorp zero trust access model implementation
- `implementing-bgp-security-with-rpki` — BGP route origin validation using RPKI with ROAs
- `implementing-browser-isolation-for-zero-trust` — Remote browser isolation (RBI) for zero trust architecture
- `implementing-canary-tokens-for-network-intrusion` — Deploy DNS, HTTP, and AWS API key canary tokens
- `implementing-cisa-zero-trust-maturity-model` — CISA Zero Trust Maturity Model v2.0 across five pillars
- `implementing-cloud-dlp-for-data-protection` — Cloud DLP using Amazon Macie, Azure Purview, and Google DLP
- `implementing-cloud-security-posture-management` — Cloud Security Posture Management (CSPM) for continuous monitoring
- `implementing-cloud-trail-log-analysis` — AWS CloudTrail log analysis for security monitoring and threat detection
- `implementing-cloud-vulnerability-posture-management` — Cloud vulnerability posture management with Security Hub and Defender
- `implementing-cloud-waf-rules` — Deploy and tune Web Application Firewall rules for cloud applications
- `implementing-cloud-workload-protection` — Cloud workload protection using AWS and GCP APIs
- `implementing-code-signing-for-artifacts` — Code signing for build artifacts to ensure supply chain integrity
- `implementing-conditional-access-policies-azure-ad` — Entra ID Conditional Access policies for risk-based access control
- `implementing-conduit-security-for-ot-remote-access` — Secure conduit architecture for OT remote access
- `implementing-container-image-minimal-base-with-distroless` — Reduce container attack surface with distroless base images
- `implementing-container-network-policies-with-calico` — Kubernetes network segmentation using Calico CNI policies
- `implementing-continuous-security-validation-with-bas` — Breach and Attack Simulation for continuous security validation
- `implementing-data-loss-prevention-with-microsoft-purview` — Data loss prevention policies using Microsoft Purview
- `implementing-ddos-mitigation-with-cloudflare` — Cloudflare DDoS protection with managed rulesets and rate limiting
- `implementing-deception-based-detection-with-canarytoken` — Canary Tokens via Thinkst Canary API for deception-based detection
- `implementing-delinea-secret-server-for-pam` — Delinea Secret Server for privileged access management
- `implementing-device-posture-assessment-in-zero-trust` — Device posture assessment as a zero trust access control
- `implementing-devsecops-security-scanning` — Integrate SAST, DAST, and SCA into CI/CD pipelines
- `implementing-diamond-model-analysis` — Diamond Model of Intrusion Analysis for structured threat analysis
- `implementing-digital-signatures-with-ed25519` — Ed25519 high-performance digital signatures using Edwards curves
- `implementing-disk-encryption-with-bitlocker` — Full disk encryption using Microsoft BitLocker on Windows
- `implementing-dmarc-dkim-spf-email-security` — SPF, DKIM, and DMARC for email authentication
- `implementing-dragos-platform-for-ot-monitoring` — Dragos Platform for OT network monitoring and threat detection
- `implementing-ebpf-security-monitoring` — eBPF-based security monitoring using Cilium Tetragon
- `implementing-email-sandboxing-with-proofpoint` — Email sandboxing for detonating suspicious attachments and URLs
- `implementing-endpoint-detection-with-wazuh` — Deploy and configure Wazuh SIEM/XDR for endpoint detection
- `implementing-endpoint-dlp-controls` — Endpoint Data Loss Prevention (DLP) controls to detect and prevent data exfiltration
- `implementing-end-to-end-encryption-for-messaging` — End-to-end encryption ensuring only communicating parties can read messages
- `implementing-envelope-encryption-with-aws-kms` — Envelope encryption using data keys encrypted with AWS KMS customer master keys
- `implementing-epss-score-for-vulnerability-prioritization` — Integrate EPSS API to prioritize vulnerabilities by exploitation probability
- `implementing-file-integrity-monitoring-with-aide` — Configure AIDE for file integrity monitoring and change detection
- `implementing-fuzz-testing-in-cicd-with-aflplusplus` — Integrate AFL++ fuzz testing into CI/CD pipelines
- `implementing-gcp-binary-authorization` — GCP Binary Authorization to enforce deploy-time security controls
- `implementing-gcp-organization-policy-constraints` — GCP Organization Policy constraints to enforce security guardrails
- `implementing-gcp-vpc-firewall-rules` — GCP VPC firewall rules to enforce network segmentation
- `implementing-gdpr-data-protection-controls` — GDPR data protection controls for EU compliance
- `implementing-gdpr-data-subject-access-request` — Automate GDPR Data Subject Access Request (DSAR) workflows
- `implementing-github-advanced-security-for-code-scanning` — GitHub Advanced Security with CodeQL for automated static analysis
- `implementing-google-workspace-admin-security` — Google Workspace security hardening including admin controls
- `implementing-google-workspace-phishing-protection` — Google Workspace advanced phishing and malware protection
- `implementing-google-workspace-sso-configuration` — SAML 2.0 SSO for Google Workspace with third-party IdP
- `implementing-hardware-security-key-authentication` — FIDO2/WebAuthn hardware security key authentication
- `implementing-hashicorp-vault-dynamic-secrets` — HashiCorp Vault dynamic secrets for database credentials and cloud tokens
- `implementing-honeypot-for-ransomware-detection` — Deploy canary files, honeypot shares, and decoy systems for ransomware detection
- `implementing-honeytokens-for-breach-detection` — Deploy canary tokens and honeytokens for breach detection
- `implementing-ics-firewall-with-tofino` — Deploy Tofino industrial firewalls for ICS network protection
- `implementing-identity-governance-with-sailpoint` — SailPoint IdentityNow/IdentityIQ for identity governance
- `implementing-identity-verification-for-zero-trust` — Continuous identity verification for zero trust using phishing-resistant MFA
- `implementing-iec-62443-security-zones` — IEC 62443 security zones and conduits for ICS/SCADA segmentation
- `implementing-image-provenance-verification-with-cosign` — Sign and verify container image provenance using Sigstore Cosign
- `implementing-immutable-backup-with-restic` — Immutable backup strategy using restic with S3-compatible storage
- `implementing-infrastructure-as-code-security-scanning` — Automated security scanning for Infrastructure as Code (Terraform, CloudFormation)
- `implementing-iso-27001-information-security-management` — ISO/IEC 27001:2022 information security management system
- `implementing-just-in-time-access-provisioning` — Just-In-Time (JIT) access provisioning to eliminate standing privileges
- `implementing-jwt-signing-and-verification` — JWT signing and verification using RS256/ES256 algorithms
- `implementing-kubernetes-network-policy-with-calico` — Kubernetes network segmentation using Calico NetworkPolicy
- `implementing-kubernetes-pod-security-standards` — Pod Security Standards (PSS) for Kubernetes pod hardening
- `implementing-llm-guardrails-for-security` — Input and output validation guardrails for LLM-powered applications
- `implementing-log-forwarding-with-fluentd` — Fluentd and Fluent Bit for centralized log aggregation and routing
- `implementing-log-integrity-with-blockchain` — Append-only log integrity chain using SHA-256 hash chaining
- `implementing-memory-protection-with-dep-aslr` — Memory protection with DEP (Data Execution Prevention) and ASLR
- `implementing-microsegmentation-with-guardicore` — Microsegmentation using Akamai Guardicore Segmentation
- `implementing-mimecast-targeted-attack-protection` — Mimecast Targeted Threat Protection including URL and Attachment Protect
- `implementing-mitre-attack-coverage-mapping` — MITRE ATT&CK coverage mapping to identify detection gaps
- `implementing-mobile-application-management` — Mobile Application Management (MAM) policies for enterprise data protection
- `implementing-mtls-for-zero-trust-services` — Mutual TLS (mTLS) authentication between microservices
- `implementing-nerc-cip-compliance-controls` — NERC CIP compliance controls for electric reliability
- `implementing-network-access-control` — 802.1X port-based network access control using RADIUS
- `implementing-network-access-control-with-cisco-ise` — Cisco ISE for 802.1X wired and wireless authentication
- `implementing-network-deception-with-honeypots` — Network honeypots using OpenCanary, T-Pot, or Cowrie
- `implementing-network-intrusion-prevention-with-suricata` — Suricata as network intrusion prevention system (IPS)
- `implementing-network-policies-for-kubernetes` — Kubernetes NetworkPolicies for pod-level network segmentation
- `implementing-network-segmentation-for-ot` — Network segmentation in Operational Technology environments
- `implementing-network-segmentation-with-firewall-zones` — Network segmentation using firewall security zones
- `implementing-network-traffic-analysis-with-arkime` — Arkime for full packet capture network traffic analysis
- `implementing-network-traffic-baselining` — Network traffic baselines from NetFlow/IPFIX data
- `implementing-next-generation-firewall-with-palo-alto` — Palo Alto Networks next-generation firewall configuration
- `implementing-opa-gatekeeper-for-policy-enforcement` — OPA Gatekeeper for Kubernetes admission policy enforcement
- `implementing-ot-incident-response-playbook` — OT-specific incident response playbooks
- `implementing-ot-network-traffic-analysis-with-nozomi` — Nozomi Networks Guardian for passive OT network monitoring
- `implementing-pam-for-database-access` — Privileged access management for database systems
- `implementing-passwordless-authentication-with-fido2` — FIDO2/WebAuthn passwordless authentication using security keys
- `implementing-passwordless-auth-with-microsoft-entra` — Passwordless authentication using Microsoft Entra ID
- `implementing-patch-management-for-ot-systems` — Structured patch management for OT systems
- `implementing-patch-management-workflow` — Systematic patch management process for identifying and deploying updates
- `implementing-pci-dss-compliance-controls` — PCI DSS 4.0.1 compliance controls for payment card security
- `implementing-pod-security-admission-controller` — Kubernetes Pod Security Admission for baseline and restricted policies
- `implementing-policy-as-code-with-open-policy-agent` — Open Policy Agent (OPA) and Gatekeeper for policy as code
- `implementing-privileged-access-management-with-cyberark` — CyberArk PAM to discover, vault, rotate, and audit privileged credentials
- `implementing-privileged-access-workstation` — Privileged Access Workstations (PAWs) with device isolation
- `implementing-privileged-session-monitoring` — Privileged session monitoring and recording
- `implementing-proofpoint-email-security-gateway` — Proofpoint Email Protection as secure email gateway
- `implementing-purdue-model-network-segmentation` — Purdue Enterprise Reference Architecture network segmentation
- `implementing-ransomware-backup-strategy` — Ransomware-resilient backup strategy following 3-2-1-1-0 rule
- `implementing-ransomware-kill-switch-detection` — Detect and exploit ransomware kill switch mechanisms
- `implementing-rapid7-insightvm-for-scanning` — Rapid7 InsightVM Security Console and Scan Engines for vulnerability scanning
- `implementing-rbac-hardening-for-kubernetes` — Kubernetes RBAC hardening with least-privilege role definitions
- `implementing-rsa-key-pair-management` — RSA key pair management for asymmetric cryptographic operations
- `implementing-runtime-application-self-protection` — Runtime Application Self-Protection (RASP) agents
- `implementing-runtime-security-with-tetragon` — eBPF-based runtime security observability with Cilium Tetragon
- `implementing-saml-sso-with-okta` — SAML 2.0 SSO using Okta as Identity Provider
- `implementing-scim-provisioning-with-okta` — SCIM 2.0 automated user provisioning and deprovisioning with Okta
- `implementing-secret-scanning-with-gitleaks` — Gitleaks for detecting and preventing secret leaks in repositories
- `implementing-secrets-management-with-vault` — HashiCorp Vault for centralized secrets management
- `implementing-secrets-scanning-in-ci-cd` — Integrate gitleaks and trufflehog into CI/CD for leaked secret detection
- `implementing-security-chaos-engineering` — Security chaos engineering experiments for resilience validation
- `implementing-security-information-sharing-with-stix2` — STIX 2.1 threat intelligence object creation and sharing
- `implementing-security-monitoring-with-datadog` — Datadog Cloud SIEM and Cloud Security Platform monitoring
- `implementing-semgrep-for-custom-sast-rules` — Custom Semgrep SAST rules for application-specific vulnerability detection
- `implementing-siem-correlation-rules-for-apt` — Multi-event correlation rules for APT lateral movement detection
- `implementing-siem-use-cases-for-detection` — SIEM detection use cases with correlation rules and threshold tuning
- `implementing-siem-use-case-tuning` — SIEM detection rule tuning to reduce false positives
- `implementing-sigstore-for-software-signing` — Sigstore-based software signing and verification using Cosign
- `implementing-soar-automation-with-phantom` — SOAR workflows using Splunk SOAR (Phantom)
- `implementing-soar-playbook-for-phishing` — Automated phishing incident response using Splunk SOAR
- `implementing-soar-playbook-with-palo-alto-xsoar` — Automated incident response playbooks in Cortex XSOAR
- `implementing-stix-taxii-feed-integration` — STIX/TAXII feed integration for threat intelligence sharing
- `implementing-supply-chain-security-with-in-toto` — Software supply chain integrity verification with in-toto
- `implementing-syslog-centralization-with-rsyslog` — rsyslog for centralized log collection with TLS encryption
- `implementing-taxii-server-with-opentaxii` — OpenTAXII server for STIX-formatted threat intelligence sharing
- `implementing-threat-intelligence-lifecycle-management` — Structured threat intelligence lifecycle management
- `implementing-threat-modeling-with-mitre-attack` — Threat modeling using MITRE ATT&CK framework
- `implementing-ticketing-system-for-incidents` — Integrated incident ticketing system connecting SIEM alerts
- `implementing-usb-device-control-policy` — USB device control policies to restrict unauthorized removable storage
- `implementing-velociraptor-for-ir-collection` — Velociraptor for scalable endpoint forensic artifact collection
- `implementing-vulnerability-management-with-greenbone` — Deploy and operate Greenbone/OpenVAS vulnerability management using the
- `implementing-vulnerability-remediation-sla` — Vulnerability remediation SLAs define mandatory timeframes for patching
- `implementing-vulnerability-sla-breach-alerting` — Build automated alerting for vulnerability remediation SLA breaches with
- `implementing-web-application-logging-with-modsecurity` — Configure ModSecurity WAF with OWASP Core Rule Set (CRS) for web application
- `implementing-zero-knowledge-proof-for-authentication` — Zero-Knowledge Proofs (ZKPs) allow a prover to demonstrate knowledge
- `implementing-zero-standing-privilege-with-cyberark` — Deploy CyberArk Secure Cloud Access to eliminate standing privileges
- `implementing-zero-trust-dns-with-nextdns` — Implement NextDNS as a zero trust DNS filtering layer with encrypted
- `implementing-zero-trust-for-saas-applications` — Implementing zero trust access controls for SaaS applications using
- `implementing-zero-trust-in-cloud` — This skill guides organizations through implementing zero trust architecture
- `implementing-zero-trust-network-access` — Implementing Zero Trust Network Access (ZTNA) in cloud environments
- `implementing-zero-trust-network-access-with-zscaler` — Implement Zero Trust Network Access using Zscaler Private Access (ZPA)
- `implementing-zero-trust-with-beyondcorp` — Deploy Google BeyondCorp Enterprise zero trust access controls using
- `implementing-zero-trust-with-hashicorp-boundary` — Implement HashiCorp Boundary for identity-aware zero trust infrastructure
- `integrating-dast-with-owasp-zap-in-pipeline` — This skill covers integrating OWASP ZAP (Zed Attack Proxy) for Dynamic
- `integrating-sast-into-github-actions-pipeline` — This skill covers integrating Static Application Security Testing (SAST)
- `intercepting-mobile-traffic-with-burpsuite` — Intercepts and analyzes HTTP/HTTPS traffic from mobile applications
- `investigating-insider-threat-indicators` — Investigates insider threat indicators including data exfiltration attempts,
- `investigating-phishing-email-incident` — Investigates phishing email incidents from initial user report through
- `investigating-ransomware-attack-artifacts` — Identify, collect, and analyze ransomware attack artifacts to determine
- `managing-cloud-identity-with-okta` — This skill covers implementing Okta as a centralized identity provider
- `managing-intelligence-lifecycle` — Manages the end-to-end cyber threat intelligence lifecycle from planning
- `mapping-mitre-attack-techniques` — Maps observed adversary behaviors, security alerts, and detection rules
- `monitoring-darkweb-sources` — Monitors dark web forums, marketplaces, paste sites, and ransomware
- `monitoring-scada-modbus-traffic-anomalies` — Monitors Modbus TCP traffic on SCADA and ICS networks to detect anomalous
- `performing-access-recertification-with-saviynt` — Configure and execute access recertification campaigns in Saviynt Enterprise
- `performing-access-review-and-certification` — Conduct systematic access reviews and certifications to ensure users
- `performing-active-directory-bloodhound-analysis` — Use BloodHound and SharpHound to enumerate Active Directory relationships
- `performing-active-directory-compromise-investigation` — Investigate Active Directory compromise by analyzing authentication logs,
- `performing-active-directory-forest-trust-attack` — Enumerate and audit Active Directory forest trust relationships using
- `performing-active-directory-penetration-test` — Conduct a focused Active Directory penetration test to enumerate domain
- `performing-active-directory-vulnerability-assessment` — Assess Active Directory security posture using PingCastle, BloodHound,
- `performing-adversary-in-the-middle-phishing-detection` — Detect and respond to Adversary-in-the-Middle (AiTM) phishing attacks
- `performing-agentless-vulnerability-scanning` — Configure and execute agentless vulnerability scanning using network
- `performing-ai-driven-osint-correlation` — Use AI and LLM-based reasoning to correlate findings across multiple
- `performing-alert-triage-with-elastic-siem` — Perform systematic alert triage in Elastic Security SIEM to rapidly classify,
- `performing-android-app-static-analysis-with-mobsf` — Performs automated static analysis of Android applications using Mobile
- `performing-api-fuzzing-with-restler` — Uses Microsoft RESTler to perform stateful REST API fuzzing by automatically
- `performing-api-inventory-and-discovery` — Performs API inventory and discovery to identify all API endpoints in
- `performing-api-rate-limiting-bypass` — Tests API rate limiting implementations for bypass vulnerabilities by
- `performing-api-security-testing-with-postman` — Uses Postman to perform structured API security testing by building
- `performing-arp-spoofing-attack-simulation` — Simulates ARP spoofing attacks in authorized lab or pentest environments
- `performing-asset-criticality-scoring-for-vulns` — Develop and apply a multi-factor asset criticality scoring model to weight
- `performing-authenticated-scan-with-openvas` — Configure and execute authenticated vulnerability scans using OpenVAS/Greenbone
- `performing-authenticated-vulnerability-scan` — Authenticated (credentialed) vulnerability scanning uses valid system
- `performing-automated-malware-analysis-with-cape` — Deploy and operate CAPEv2 sandbox for automated malware analysis with
- `performing-aws-account-enumeration-with-scout-suite` — Perform comprehensive security posture assessment of AWS accounts using
- `performing-aws-privilege-escalation-assessment` — Performing authorized privilege escalation assessments in AWS environments
- `performing-bandwidth-throttling-attack-simulation` — Simulates bandwidth throttling and network degradation attacks using
- `performing-binary-exploitation-analysis` — Analyze binary exploitation techniques including buffer overflows and
- `performing-blind-ssrf-exploitation` — Detect and exploit blind Server-Side Request Forgery vulnerabilities
- `performing-bluetooth-security-assessment` — Assess Bluetooth Low Energy device security by scanning, enumerating
- `performing-brand-monitoring-for-impersonation` — Monitor for brand impersonation attacks across domains, social media,
- `performing-clickjacking-attack-test` — Testing web applications for clickjacking vulnerabilities by assessing
- `performing-cloud-asset-inventory-with-cartography` — Perform comprehensive cloud asset inventory and relationship mapping
- `performing-cloud-forensics-investigation` — Conduct forensic investigations in cloud environments by collecting and
- `performing-cloud-forensics-with-aws-cloudtrail` — Perform forensic investigation of AWS environments using CloudTrail logs
- `performing-cloud-incident-containment-procedures` — Execute cloud-native incident containment across AWS, Azure, and GCP
- `performing-cloud-log-forensics-with-athena` — Uses AWS Athena to query CloudTrail, VPC Flow Logs, S3 access logs,
- `performing-cloud-native-forensics-with-falco` — Uses Falco YAML rules for runtime threat detection in containers and
- `performing-cloud-native-threat-hunting-with-aws-detective` — Hunt for threats in AWS environments using Detective behavior graphs,
- `performing-cloud-penetration-testing-with-pacu` — Performing authorized AWS penetration testing using Pacu, the open-source
- `performing-cloud-storage-forensic-acquisition` — Perform forensic acquisition and analysis of cloud storage services including
- `performing-container-escape-detection` — Detects container escape attempts by analyzing namespace configurations,
- `performing-container-image-hardening` — This skill covers hardening container images by minimizing attack surface,
- `performing-container-security-scanning-with-trivy` — Scan container images, filesystems, and Kubernetes manifests for vulnerabilities,
- `performing-content-security-policy-bypass` — Analyze and bypass Content Security Policy implementations to achieve
- `performing-credential-access-with-lazagne` — Extract stored credentials from compromised endpoints using the LaZagne
- `performing-cryptographic-audit-of-application` — A cryptographic audit systematically reviews an application's use of
- `performing-csrf-attack-simulation` — Testing web applications for Cross-Site Request Forgery vulnerabilities
- `performing-cve-prioritization-with-kev-catalog` — Leverage the CISA Known Exploited Vulnerabilities catalog alongside EPSS
- `performing-dark-web-monitoring-for-threats` — Dark web monitoring involves systematically scanning Tor hidden services,
- `performing-deception-technology-deployment` — Deploys deception technology including honeypots, honeytokens, and decoy
- `performing-directory-traversal-testing` — Testing web applications for path traversal vulnerabilities that allow
- `performing-disk-forensics-investigation` — Conducts disk forensics investigations using forensic imaging, file
- `performing-dmarc-policy-enforcement-rollout` — Execute a phased DMARC rollout from p=none monitoring through p=quarantine
- `performing-dns-enumeration-and-zone-transfer` — Enumerates DNS records, attempts zone transfers, brute-forces subdomains,
- `performing-dns-tunneling-detection` — Detects DNS tunneling by computing Shannon entropy of DNS query names,
- `performing-docker-bench-security-assessment` — Docker Bench for Security is an open-source script that checks dozens
- `performing-dynamic-analysis-of-android-app` — Performs runtime dynamic analysis of Android applications using Frida,
- `performing-dynamic-analysis-with-any-run` — Performs interactive dynamic malware analysis using the ANY.RUN cloud
- `performing-endpoint-forensics-investigation` — Performs digital forensics investigation on compromised endpoints including
- `performing-endpoint-vulnerability-remediation` — Performs vulnerability remediation on endpoints by prioritizing CVEs
- `performing-entitlement-review-with-sailpoint-iiq` — Performs entitlement review and access certification campaigns using
- `performing-external-network-penetration-test` — Conduct a comprehensive external network penetration test to identify
- `performing-false-positive-reduction-in-siem` — Perform systematic SIEM false positive reduction through rule tuning,
- `performing-file-carving-with-foremost` — Recover files from disk images and unallocated space using Foremost's
- `performing-firmware-extraction-with-binwalk` — Performs firmware image extraction and analysis using binwalk to identify
- `performing-firmware-malware-analysis` — Analyzes firmware images for embedded malware, backdoors, and unauthorized
- `performing-fuzzing-with-aflplusplus` — Perform coverage-guided fuzzing of compiled binaries using AFL++ (American
- `performing-gcp-penetration-testing-with-gcpbucketbrute` — Perform GCP security testing using GCPBucketBrute for storage bucket
- `performing-gcp-security-assessment-with-forseti` — Performing comprehensive security assessments of Google Cloud Platform
- `performing-graphql-depth-limit-attack` — Execute and test GraphQL depth limit attacks using deeply nested recursive
- `performing-graphql-introspection-attack` — Performs GraphQL introspection attacks to extract the full API schema
- `performing-graphql-security-assessment` — Assessing GraphQL API endpoints for introspection leaks, injection attacks,
- `performing-hardware-security-module-integration` — Integrate Hardware Security Modules (HSMs) using PKCS#11 interface for
- `performing-hash-cracking-with-hashcat` — Hash cracking is an essential skill for penetration testers and security
- `performing-http-parameter-pollution-attack` — Execute HTTP Parameter Pollution attacks to bypass input validation,
- `performing-ics-asset-discovery-with-claroty` — Perform comprehensive ICS/OT asset discovery using Claroty xDome platform,
- `performing-indicator-lifecycle-management` — Indicator lifecycle management tracks IOCs from initial discovery through
- `performing-initial-access-with-evilginx3` — Perform authorized initial access using EvilGinx3 adversary-in-the-middle
- `performing-insider-threat-investigation` — Investigates insider threat incidents involving employees, contractors,
- `performing-ioc-enrichment-automation` — Automates Indicator of Compromise (IOC) enrichment by orchestrating
- `performing-ios-app-security-assessment` — Performs comprehensive iOS application security assessments using Frida
- `performing-iot-security-assessment` — Performs comprehensive security assessments of IoT devices and their
- `performing-ip-reputation-analysis-with-shodan` — Analyze IP address reputation using the Shodan API to identify open ports,
- `performing-jwt-none-algorithm-attack` — Execute and test the JWT none algorithm attack to bypass signature verification
- `performing-kerberoasting-attack` — Kerberoasting is a post-exploitation technique that targets service accounts
- `performing-kubernetes-cis-benchmark-with-kube-bench` — Audit Kubernetes cluster security posture against CIS benchmarks using
- `performing-kubernetes-etcd-security-assessment` — Assess the security posture of Kubernetes etcd clusters by evaluating
- `performing-kubernetes-penetration-testing` — Kubernetes penetration testing systematically evaluates cluster security
- `performing-lateral-movement-detection` — Detects lateral movement techniques including Pass-the-Hash, PsExec,
- `performing-lateral-movement-with-wmiexec` — Perform lateral movement across Windows networks using WMI-based remote
- `performing-linux-log-forensics-investigation` — Perform forensic investigation of Linux system logs including syslog,
- `performing-log-analysis-for-forensic-investigation` — Collect, parse, and correlate system, application, and security logs
- `performing-log-source-onboarding-in-siem` — Perform structured log source onboarding into SIEM platforms by configuring
- `performing-malware-hash-enrichment-with-virustotal` — Enrich malware file hashes using the VirusTotal API to retrieve detection
- `performing-malware-ioc-extraction` — Malware IOC extraction is the process of analyzing malicious software
- `performing-malware-persistence-investigation` — Systematically investigate all persistence mechanisms on Windows and
- `performing-malware-triage-with-yara` — Performs rapid malware triage and classification using YARA rules to
- `performing-memory-forensics-with-volatility3` — Analyze volatile memory dumps using Volatility 3 to extract running processes,
- `performing-memory-forensics-with-volatility3-plugins` — Analyze memory dumps using Volatility3 plugins to detect injected code,
- `performing-mobile-app-certificate-pinning-bypass` — Bypasses SSL/TLS certificate pinning implementations in Android and
- `performing-mobile-device-forensics-with-cellebrite` — Acquire and analyze mobile device data using Cellebrite UFED and open-source
- `performing-network-forensics-with-wireshark` — Capture and analyze network traffic using Wireshark and tshark to reconstruct
- `performing-network-packet-capture-analysis` — Perform forensic analysis of network packet captures (PCAP/PCAPNG) using
- `performing-network-traffic-analysis-with-tshark` — Automate network traffic analysis using tshark and pyshark for protocol
- `performing-network-traffic-analysis-with-zeek` — Deploy Zeek network security monitor to capture, parse, and analyze network
- `performing-nist-csf-maturity-assessment` — The NIST Cybersecurity Framework (CSF) 2.0, released in February 2024,
- `performing-oauth-scope-minimization-review` — Performs OAuth 2.0 scope minimization review to identify over-permissioned
- `performing-oil-gas-cybersecurity-assessment` — This skill covers conducting cybersecurity assessments specific to oil
- `performing-open-source-intelligence-gathering` — Open Source Intelligence (OSINT) gathering is the first active phase
- `performing-osint-with-spiderfoot` — Automate OSINT collection using SpiderFoot REST API and CLI for target
- `performing-ot-network-security-assessment` — This skill covers conducting comprehensive security assessments of Operational
- `performing-ot-vulnerability-assessment-with-claroty` — This skill covers performing vulnerability assessments in OT environments
- `performing-ot-vulnerability-scanning-safely` — Perform vulnerability scanning in OT/ICS environments safely using passive
- `performing-packet-injection-attack` — Crafts and injects custom network packets using Scapy, hping3, and Nemesis
- `performing-paste-site-monitoring-for-credentials` — Monitor paste sites like Pastebin and GitHub Gists for leaked credentials,
- `performing-phishing-simulation-with-gophish` — GoPhish is an open-source phishing simulation framework used by security
- `performing-physical-intrusion-assessment` — Conduct authorized physical penetration testing using tailgating, badge
- `performing-plc-firmware-security-analysis` — This skill covers analyzing Programmable Logic Controller (PLC) firmware
- `performing-post-quantum-cryptography-migration` — Assesses organizational readiness for post-quantum cryptography migration
- `performing-power-grid-cybersecurity-assessment` — This skill covers conducting cybersecurity assessments of electric power
- `performing-privacy-impact-assessment` — Automates the Privacy Impact Assessment (PIA) workflow including data
- `performing-privileged-account-access-review` — Conduct systematic reviews of privileged accounts to validate access
- `performing-privileged-account-discovery` — Discover and inventory all privileged accounts across enterprise infrastructure
- `performing-privilege-escalation-assessment` — Performs privilege escalation assessments on compromised Linux and Windows
- `performing-privilege-escalation-on-linux` — Linux privilege escalation involves elevating from a low-privilege user
- `performing-purple-team-atomic-testing` — Executes Atomic Red Team tests mapped to MITRE ATT&CK techniques, performs
- `performing-purple-team-exercise` — Performs purple team exercises by coordinating red team adversary emulation
- `performing-ransomware-response` — Executes a structured ransomware incident response from initial detection
- `performing-ransomware-tabletop-exercise` — Plans and facilitates tabletop exercises simulating ransomware incidents
- `performing-red-team-phishing-with-gophish` — Automate GoPhish phishing simulation campaigns using the Python gophish
- `performing-red-team-with-covenant` — Conduct red team operations using the Covenant C2 framework for authorized
- `performing-s7comm-protocol-security-analysis` — Perform security analysis of Siemens S7comm and S7CommPlus protocols
- `performing-scada-hmi-security-assessment` — Perform security assessments of SCADA Human-Machine Interface (HMI)
- `performing-sca-dependency-scanning-with-snyk` — This skill covers implementing Software Composition Analysis (SCA) using
- `performing-second-order-sql-injection` — Detect and exploit second-order SQL injection vulnerabilities where malicious
- `performing-security-headers-audit` — Auditing HTTP security headers including CSP, HSTS, X-Frame-Options,
- `performing-serverless-function-security-review` — Performing security reviews of serverless functions across AWS Lambda,
- `performing-service-account-audit` — Audit service accounts across enterprise infrastructure to identify orphaned,
- `performing-service-account-credential-rotation` — Automate credential rotation for service accounts across Active Directory,
- `performing-soap-web-service-security-testing` — Perform security testing of SOAP web services by analyzing WSDL definitions
- `performing-soc2-type2-audit-preparation` — Automates SOC 2 Type II audit preparation including gap assessment against
- `performing-soc-tabletop-exercise` — Performs tabletop exercises for SOC teams simulating security incidents
- `performing-sqlite-database-forensics` — Perform forensic analysis of SQLite databases to recover deleted records
- `performing-ssl-certificate-lifecycle-management` — SSL/TLS certificate lifecycle management encompasses the full process
- `performing-ssl-stripping-attack` — Simulates SSL stripping attacks using sslstrip, Bettercap, and mitmproxy
- `performing-ssl-tls-inspection-configuration` — Configure SSL/TLS inspection on network security devices to decrypt,
- `performing-ssl-tls-security-assessment` — Assess SSL/TLS server configurations using the sslyze Python library
- `performing-ssrf-vulnerability-exploitation` — Test for Server-Side Request Forgery vulnerabilities by probing cloud
- `performing-static-malware-analysis-with-pe-studio` — Performs static analysis of Windows PE (Portable Executable) malware
- `performing-steganography-detection` — Detect and extract hidden data embedded in images, audio, and other media
- `performing-subdomain-enumeration-with-subfinder` — Enumerate subdomains of target domains using ProjectDiscovery's Subfinder
- `performing-supply-chain-attack-simulation` — Simulate and detect software supply chain attacks including typosquatting
- `performing-thick-client-application-penetration-test` — Conduct a thick client application penetration test to identify insecure
- `performing-threat-emulation-with-atomic-red-team` — Executes Atomic Red Team tests for MITRE ATT&CK technique validation
- `performing-threat-hunting-with-elastic-siem` — Performs proactive threat hunting in Elastic Security SIEM using KQL/EQL
- `performing-threat-hunting-with-yara-rules` — Use YARA pattern-matching rules to hunt for malware, suspicious files,
- `performing-threat-intelligence-sharing-with-misp` — Use PyMISP to create, enrich, and share threat intelligence events on
- `performing-threat-landscape-assessment-for-sector` — Conduct a sector-specific threat landscape assessment by analyzing threat
- `performing-threat-modeling-with-owasp-threat-dragon` — Use OWASP Threat Dragon to create data flow diagrams, identify threats
- `performing-timeline-reconstruction-with-plaso` — Build comprehensive forensic super-timelines using Plaso (log2timeline)
- `performing-user-behavior-analytics` — Performs User and Entity Behavior Analytics (UEBA) to detect anomalous
- `performing-vlan-hopping-attack` — Simulates VLAN hopping attacks using switch spoofing and double tagging
- `performing-vulnerability-scanning-with-nessus` — Performs authenticated and unauthenticated vulnerability scanning using
- `performing-web-application-firewall-bypass` — Bypass Web Application Firewall protections using encoding techniques,
- `performing-web-application-penetration-test` — Performs systematic security testing of web applications following the
- `performing-web-application-scanning-with-nikto` — Nikto is an open-source web server and web application scanner that tests
- `performing-web-application-vulnerability-triage` — Triage web application vulnerability findings from DAST/SAST scanners
- `performing-web-cache-deception-attack` — Execute web cache deception attacks by exploiting path normalization
- `performing-web-cache-poisoning-attack` — Exploiting web cache mechanisms to serve malicious content to other users
- `performing-wifi-password-cracking-with-aircrack` — Captures WPA/WPA2 handshakes and performs offline password cracking
- `performing-windows-artifact-analysis-with-eric-zimmerman-tools` — Perform comprehensive Windows forensic artifact analysis using Eric Zimmerman's
- `performing-wireless-network-penetration-test` — Execute a wireless network penetration test to assess WiFi security by
- `performing-wireless-security-assessment-with-kismet` — Conduct wireless network security assessments using Kismet to detect
- `performing-yara-rule-development-for-detection` — Develop precise YARA rules for malware detection by identifying unique
- `prioritizing-vulnerabilities-with-cvss-scoring` — The Common Vulnerability Scoring System (CVSS) is the industry standard
- `processing-stix-taxii-feeds` — Processes STIX 2.1 threat intelligence bundles delivered via TAXII 2.1
- `profiling-threat-actor-groups` — Develops comprehensive threat actor profiles for APT groups, criminal
- `recovering-deleted-files-with-photorec` — Recover deleted files from disk images and storage media using PhotoRec's
- `recovering-from-ransomware-attack` — Executes structured recovery from a ransomware incident following NIST
- `remediating-s3-bucket-misconfiguration` — This skill provides step-by-step procedures for identifying and remediating
- `reverse-engineering-android-malware-with-jadx` — Reverse engineers malicious Android APK files using JADX decompiler
- `reverse-engineering-dotnet-malware-with-dnspy` — Reverse engineers .NET malware using dnSpy decompiler and debugger to
- `reverse-engineering-ios-app-with-frida` — Reverse engineers iOS applications using Frida dynamic instrumentation
- `reverse-engineering-malware-with-ghidra` — Reverse engineers malware binaries using NSA''s Ghidra disassembler
- `reverse-engineering-ransomware-encryption-routine` — Reverse engineer ransomware encryption routines to identify cryptographic
- `reverse-engineering-rust-malware` — Reverse engineer Rust-compiled malware using IDA Pro and Ghidra with
- `scanning-container-images-with-grype` — Scan container images for known vulnerabilities using Anchore Grype with
- `scanning-containers-with-trivy-in-cicd` — This skill covers integrating Aqua Security''s Trivy scanner into CI/CD
- `scanning-docker-images-with-trivy` — Trivy is a comprehensive open-source vulnerability scanner by Aqua Security
- `scanning-infrastructure-with-nessus` — Tenable Nessus is the industry-leading vulnerability scanner used to
- `scanning-kubernetes-manifests-with-kubesec` — Perform security risk analysis on Kubernetes resource manifests using
- `scanning-network-with-nmap-advanced` — Performs advanced network reconnaissance using Nmap''s scripting engine,
- `securing-api-gateway-with-aws-waf` — Securing API Gateway endpoints with AWS WAF by configuring managed rule
- `securing-aws-iam-permissions` — This skill guides practitioners through hardening AWS Identity and Access
- `securing-aws-lambda-execution-roles` — Securing AWS Lambda execution roles by implementing least-privilege
- `securing-azure-with-microsoft-defender` — This skill instructs security practitioners on deploying Microsoft Defender
- `securing-container-registry-images` — Securing container registry images by implementing vulnerability scanning
- `securing-container-registry-with-harbor` — Harbor is an open-source container registry that provides security features
- `securing-github-actions-workflows` — This skill covers hardening GitHub Actions workflows against supply
- `securing-helm-chart-deployments` — Secure Helm chart deployments by validating chart integrity, scanning
- `securing-historian-server-in-ot-environment` — This skill covers hardening and securing process historian servers (OSIsoft
- `securing-kubernetes-on-cloud` — This skill covers hardening managed Kubernetes clusters on EKS, AKS,
- `securing-remote-access-to-ot-environment` — This skill covers implementing secure remote access to OT/ICS environments
- `securing-serverless-functions` — This skill covers security hardening for serverless compute platforms
- `testing-android-intents-for-vulnerabilities` — Tests Android inter-process communication (IPC) through intents for
- `testing-api-authentication-weaknesses` — Tests API authentication mechanisms for weaknesses including broken
- `testing-api-for-broken-object-level-authorization` — Tests REST and GraphQL APIs for Broken Object Level Authorization (BOLA/IDOR)
- `testing-api-for-mass-assignment-vulnerability` — Tests APIs for mass assignment (auto-binding) vulnerabilities where
- `testing-api-security-with-owasp-top-10` — Systematically assessing REST and GraphQL API endpoints against the OWASP
- `testing-cors-misconfiguration` — Identifying and exploiting Cross-Origin Resource Sharing misconfigurations
- `testing-for-broken-access-control` — Systematically testing web applications for broken access control vulnerabilities
- `testing-for-business-logic-vulnerabilities` — Identifying flaws in application business logic that allow price manipulation,
- `testing-for-email-header-injection` — Test web application email functionality for SMTP header injection vulnerabilities
- `testing-for-host-header-injection` — Test web applications for HTTP Host header injection vulnerabilities
- `testing-for-json-web-token-vulnerabilities` — Test JWT implementations for critical vulnerabilities including algorithm
- `testing-for-open-redirect-vulnerabilities` — Identify and test open redirect vulnerabilities in web applications by
- `testing-for-sensitive-data-exposure` — Identifying sensitive data exposure vulnerabilities including API key
- `testing-for-xml-injection-vulnerabilities` — Test web applications for XML injection vulnerabilities including XXE,
- `testing-for-xss-vulnerabilities` — Tests web applications for Cross-Site Scripting (XSS) vulnerabilities
- `testing-for-xss-vulnerabilities-with-burpsuite` — Identifying and validating cross-site scripting vulnerabilities using
- `testing-for-xxe-injection-vulnerabilities` — Discovering and exploiting XML External Entity injection vulnerabilities
- `testing-jwt-token-security` — Assessing JSON Web Token implementations for cryptographic weaknesses,
- `testing-mobile-api-authentication` — Tests authentication and authorization mechanisms in mobile application
- `testing-oauth2-implementation-flaws` — Tests OAuth 2.0 and OpenID Connect implementations for security flaws
- `testing-ransomware-recovery-procedures` — Test and validate ransomware recovery procedures including backup restore
- `testing-websocket-api-security` — Tests WebSocket API implementations for security vulnerabilities including
- `tracking-threat-actor-infrastructure` — Threat actor infrastructure tracking involves monitoring and mapping
- `triaging-security-alerts-in-splunk` — Triages security alerts in Splunk Enterprise Security by classifying
- `triaging-security-incident` — Performs initial triage of security incidents to determine severity,
- `triaging-security-incident-with-ir-playbook` — Classify and prioritize security incidents using structured IR playbooks
- `triaging-vulnerabilities-with-ssvc-framework` — Triage and prioritize vulnerabilities using CISA's Stakeholder-Specific
- `validating-backup-integrity-for-recovery` — Validate backup integrity through cryptographic hash verification, automated

### Research (6 skills)
- `search-first` — Search-driven problem solving
- `deep-research` — Deep research methodology
- `competitive-analysis` — Competitive analysis
- `codebase-exploration` — Codebase exploration strategies
- `architecture-decision-records` — ADR documentation
- `goal-planning` — Goal planning and strategic decomposition

### Orchestration (10 skills)
- `swarm-coordination` — Multi-agent swarm coordination
- `consensus-protocols` — Multi-agent consensus
- `memory-management` — Memory system management
- `workflow-automation` — Workflow automation
- `skill-discovery` — Skill discovery and recommendation
- `multi-agent-planning` — Multi-agent task planning
- `memory-persistence` — Memory persistence strategies
- `continuous-learning` — Continuous learning from interactions
- `context-management` — Context window management
- `agent-eval` — Agent performance evaluation

### DevOps (7 skills)
- `release-management` — Release management workflows
- `github-automation` — GitHub automation
- `monitoring-observability` — Monitoring and observability
- `git-workflow` — Git workflow best practices
- `deployment-patterns` — Deployment patterns
- `database-migrations` — Database migration strategies
- `ci-cd-pipeline` — CI/CD pipeline design

### Data & ML (7 skills)
- `performance-benchmarking` — Performance benchmarking
- `neural-training` — Neural network training
- `training-workflow` — ML training workflows
- `rag-patterns` — RAG (Retrieval-Augmented Generation) patterns
- `model-evaluation` — ML model evaluation
- `feature-engineering` — Feature engineering
- `data-pipeline` — Data pipeline design

### Framework (10 skills)
- `mobile-dev` — Mobile development patterns
- `typescript-patterns` — TypeScript best practices
- `react-patterns` — React patterns
- `python-patterns` — Python best practices
- `nextjs-patterns` — Next.js patterns
- `nestjs-patterns` — NestJS patterns
- `fastapi-patterns` — FastAPI patterns
- `express-patterns` — Express.js patterns
- `docker-patterns` — Docker containerization
- `django-patterns` — Django patterns

### Documentation (5 skills)
- `api-docs` — API documentation generation
- `documentation-lookup` — Documentation search
- `code-documentation` — Code documentation
- `changelog-generation` — Changelog generation
- `api-documentation` — API documentation best practices

### Battery (4 skills)
- `ecm-simulation` — ECM simulation with chemistry-specific OCV-SOC lookup tables
- `maccor-scripting` — Maccor equipment scripting
- `knowledge-base-wiki` — Knowledge base management
- `battery-testing` — Battery testing procedures

### Data Processing (1 skill)
- `spreadsheets` — Spreadsheet creation, modification, and analysis (.xlsx/.xls) with formulas, formatting, charts, and data validation

### Browser (5 skills)
- `browser-automation` — Core browser automation for controlling web pages (observe, interact, extract, navigate)
- `web-form-filling` — Structured approach to filling web forms with field type handling and validation
- `web-scraping` — Extract structured data from web pages with pagination and deduplication
- `web-navigation` — Navigate the web effectively with search engines, multi-tab browsing, and redirect handling
- `web-testing` — Test web applications through the browser with assertion patterns and reporting

### Optimization (5 skills)
- `parallel-execution` — Parallel task execution
- `latency-optimization` — Latency optimization
- `cost-aware-inference` — Cost-aware model selection
- `context-budget` — Context budget management
- `benchmark-optimization` — Benchmark optimization

## Core Workflow Pipeline

Before ANY agent acts, a mandatory pipeline of core-workflow skills governs how the system collects context, asks questions, and validates understanding. This pipeline is NOT optional and applies to ALL domains.

### The Five-Phase Gated Pipeline

```
User message arrives
    |
    v
[1] ACTIVATION — Route to applicable core-workflow skills
    |
    v
[2] RATIONALE — Should we even do this? Challenge the request.
    |   Present options: A) Do it  B) Simplify  C) Use alternative  D) Skip
    |
    v  (user selects A or B)
[3] INTENT-DISCOVERY — What exactly is needed?
    |   Ask ONE question at a time (prefer multiple choice).
    |   Present 2-3 approaches with trade-offs.
    |   Get explicit user approval on the plan.
    |
    v  (plan approved)
[4] REFERENCE-ENGINE — Find proven references before building.
    |   Search codebase, standards, published work.
    |   Build on foundations, not assumptions.
    |
    v  (references located)
[5] DOMAIN EXECUTION — The domain agent executes the approved plan.
    |
    v
[6] COMPLETION-GATE — Verify output matches plan with fresh evidence.
    |   No hedging. No "should work". Only verified facts.
    |
    v
Response delivered to user
```

### Core Workflow Skills (5 skills)

| Skill | Prime Directive | When It Fires |
|-------|----------------|---------------|
| `activation` | Invoke applicable skills BEFORE any response | Every user message |
| `rationale` | NO WORK without questioning whether it's worth doing | Before any creative/action work |
| `intent-discovery` | NO IMPLEMENTATION without a validated plan first | After rationale passes, before domain execution |
| `reference-engine` | NO BUILDING without a reference | During intent-discovery and before domain execution |
| `completion-gate` | NO COMPLETION assertion without fresh verification evidence | Before delivering any output |

### Key Behavioral Rules

1. **One question at a time** — Never overwhelm with multiple questions
2. **Prefer multiple choice** — Reduce cognitive load, accelerate convergence
3. **Present 2-3 approaches** — Always offer alternatives with trade-offs and a recommendation
4. **Never skip the pipeline** — Even "simple" tasks benefit from structured thinking
5. **Scale depth to complexity** — Trivial tasks get quick passes; complex tasks get full discovery
6. **Hedging is prohibited** — "Should work" is not acceptable; produce evidence
7. **Cognitive traps are pre-empted** — Each skill contains a table of rationalizations vs. truth to prevent skipping

### Proportional Application

| Complexity | Rationale | Intent-Discovery | Reference-Engine | Completion-Gate |
|-----------|-----------|------------------|------------------|-----------------|
| Trivial | Skip | Skip | Skip | Skip |
| Simple | Quick pass | 1-2 questions | 1 search | Verify output |
| Moderate | 5-point analysis | Full questions | 2-3 references | Full check |
| Complex | Full analysis | Full discovery | Deep research | Full check |

## Invocation

Agents are invoked via the Orchestrator which routes requests based on intent classification. The routing process:

1. User sends a message to the Orchestrator
2. **ACTIVATION** fires — determines which core-workflow skills apply
3. **RATIONALE** fires (if applicable) — challenges whether the work is worth doing, presents A/B/C/D options
4. RouterAgent classifies intent into one of 6 domains: CODE, DOCUMENT, BATTERY, DEVOPS, RESEARCH, PLATFORM
5. **INTENT-DISCOVERY** fires — asks clarifying questions one at a time, presents 2-3 approaches, gets plan approval
6. **REFERENCE-ENGINE** fires — locates proven references before building
7. Orchestrator selects appropriate domain agent
8. Orchestrator loads relevant skills based on intent, keywords, AND core-workflow pipeline state
9. Domain agent executes approved plan with skills injected as context using RARV cycle (Reason → Act → Reflect → Verify)
10. **COMPLETION-GATE** fires — verifies output matches plan with fresh evidence
11. Quality gate runs with 3 blind reviewers; retries up to 3 times on failure
12. Continuity state persisted to `.agentix/CONTINUITY.md` after each execution
13. Response streams back to user

### A2A Protocol

Agents can be invoked directly via the A2A (Agent-to-Agent) protocol:

```
POST /api/a2a/{agent-id}
Content-Type: application/json

{
  "message": "Your request here"
}
```

### Structured Prompt Format

All agent interactions follow this structure:

```
## GOAL
[What success looks like — measurable outcome]

## CONSTRAINTS
[Hard limits — what you cannot do]

## CONTEXT
[Files to read, previous attempts, related decisions]

## OUTPUT
[Exact deliverables expected — file paths, formats]
```

### Intent-to-Agent Mapping

| Intent | Domain | Agent | Skill Domains |
|--------|--------|-------|---------------|
| `CODE_GENERATION` | CODE | `code-agent` | code, framework, optimization |
| `CODE_EXECUTION` | CODE | `code-agent` | code, devops |
| `CODE_REVIEW` | CODE | `code-agent` | code, security |
| `SECURITY_AUDIT` | CODE | `code-agent` | security |
| `TEST_GENERATION` | CODE | `code-agent` | code |
| `DOCUMENT_ANALYSIS` | DOCUMENT | `document-agent` | documentation, research |
| `SUMMARIZATION` | DOCUMENT | `summary-agent` | documentation |
| `GENERAL_CHAT` | RESEARCH | `general-agent` | orchestration, research |
| `GITHUB_ANALYSIS` | DEVOPS | `github-agent` | devops, code |
| `BATTERY_CELL_PROCEDURE` | BATTERY | `battery-agent` | battery |
| `ECM_SIMULATION` | BATTERY | `ecm-simulation-agent` | battery, data-ml |
| `MACCOR_SCRIPT` | BATTERY | `maccor-agent` | battery |
| `CELL_MODULE_INVENTORY` | BATTERY | `cell-module-inventory-agent` | battery, data-ml |
| `SKILL_MANAGEMENT` | PLATFORM | `skill-manager-agent` | orchestration |
| `BROWSER_AUTOMATION` | BROWSER | `browser-agent` | browser |
| `SPREADSHEET` | DATA_PROCESSING | `code-agent` | data-processing |
| `DATA_ANALYSIS` | CODE | `code-agent` | data-ml, code, research |
| `CYBERSECURITY_ANALYSIS` | CYBERSECURITY | `cybersecurity-agent` | security |
| `INCIDENT_RESPONSE` | CYBERSECURITY | `cybersecurity-agent` | security |
| `THREAT_HUNTING` | CYBERSECURITY | `cybersecurity-agent` | security |
| `DIGITAL_FORENSICS` | CYBERSECURITY | `cybersecurity-agent` | security |
| `PENETRATION_TESTING` | CYBERSECURITY | `cybersecurity-agent` | security |
| `MALWARE_ANALYSIS` | CYBERSECURITY | `cybersecurity-agent` | security |

## Skill Injection

Skills are markdown files loaded on-demand based on:
- **Core workflow first**: activation, rationale, intent-discovery, reference-engine, completion-gate always have highest priority
- **Intent mapping**: CODE intent loads code, framework, optimization skills
- **Tag matching**: Tags in user message match against skill tag lists for discovery
- **Domain filtering**: Skills filtered by domain (e.g., security, devops)
- **Limit**: Top 5 most relevant skills per request (excluding core-workflow, which is always loaded)

## Agent-to-Agent (A2A) Communication

Agents can delegate to other agents using the A2A protocol:
- Each agent exposes an A2A executor
- Agents can spawn subagents for complex sub-tasks
- Communication via structured message passing
- Supports parallel delegation for independent tasks

## Tool Access

Agents have access to real executable tools:
- **Sandbox execution**: Run code in isolated environments (Python, JS, TS, Bash)
- **File operations**: Read, write, search files
- **GitHub API**: Repository analysis, issue management
- **Memory tools**: Save/retrieve facts, build knowledge graphs
- **Web search**: Real-time information retrieval

## Priority Order for Context

1. This `AGENTS.md` file (agent discovery)
2. `.agentix/CONTINUITY.md` (session state persistence)
3. Active skills (injected based on intent)
4. Active rules (language-specific coding rules)
5. Agent system prompt
6. Conversation history

## Quality Assurance

- **RARV Cycle**: Reason → Act → Reflect → Verify execution pattern
- **Quality Gates**: Blind review system with 3 independent reviewers
- **Continuous Learning**: Agents learn from errors and improve over time
- **Memory Persistence**: Long-term memory via graph-based knowledge storage

## Session Management

Sessions persist across IDE restarts via `CONTINUITY.md`:
- Current phase and active agent
- Completed, active, and pending tasks
- Decisions made with rationale
- Open questions
- Generated artifacts

Read this file at the start of each turn to resume context.
