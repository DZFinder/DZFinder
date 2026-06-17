---
name: security-scan
description: Security vulnerability scanning across code, dependencies, configurations, and permissions to identify and remediate threats before deployment.
domain: security
subdomain: scanning
origin: agentix
tags: [security-scan, vulnerability-scan, sast, dast, code-scanning, threat-detection]
tools:
  - static-analysis
  - dependency-scanner
  - secret-detector
  - config-auditor
  - permission-reviewer
---

# Security Vulnerability Scanning

## When to Activate

- Before merging any pull request that touches security-sensitive code (auth, payments, PII handling)
- On a scheduled cadence (daily or per-sprint) for the full codebase
- When onboarding a new repository or service into the project
- After significant dependency updates or refactors
- When compliance requirements demand evidence of security review
- Before releasing to production or any public-facing environment

## Workflow

### Phase 1: Scope and Configure

1. Identify the target: repository, service, container image, or infrastructure definition.
2. Select applicable scan profiles based on the technology stack:
   - Languages present (determines SAST rulesets)
   - Package manager (determines dependency scanning approach)
   - Infrastructure-as-code present (determines config audit scope)
3. Load baseline ignore-rules and suppression files from the repository (e.g., `.snyk`, `.sarif` baselines).
4. Verify scan tool versions are current to avoid stale rule coverage.

### Phase 2: Execute Scans

#### SAST (Static Application Security Testing)

1. Run static analysis against all source files using the appropriate ruleset for each language.
2. Focus on OWASP Top 10 categories: injection, broken auth, sensitive data exposure, XXE, broken access control, misconfigurations, XSS, insecure deserialization, known-vulnerable components, insufficient logging.
3. Record findings with file path, line number, rule ID, and confidence level.
4. Cross-reference findings against existing suppression entries to avoid duplicate noise.

#### Dependency Scanning

1. Parse lockfiles (`package-lock.json`, `yarn.lock`, `Pipfile.lock`, `go.sum`, `Cargo.lock`, etc.).
2. Query vulnerability databases (NVD, GitHub Advisory DB, OSV) for each resolved dependency version.
3. Flag direct and transitive dependencies with known advisories.
4. Check for outdated major versions that may indicate unmaintained packages.

#### Secret Detection

1. Scan full git history (not just HEAD) for accidentally committed secrets, tokens, keys, and credentials.
2. Apply entropy-based detection for high-randomness strings that match secret patterns.
3. Check for common patterns: AWS keys, private keys, API tokens, database connection strings, OAuth secrets.
4. Verify findings against known false-positive patterns (test fixtures, documentation examples).

#### Configuration Audit

1. Scan infrastructure-as-code files (Terraform, CloudFormation, Kubernetes manifests, Dockerfiles).
2. Check security-relevant settings: TLS versions, cipher suites, authentication flags, network exposure, privilege escalation vectors.
3. Validate against hardening benchmarks (CIS, NIST, vendor-specific).
4. Verify environment variables do not contain secrets or insecure defaults.

#### Permission Review

1. Enumerate all service accounts, IAM roles, and API keys in use.
2. Verify each identity follows least-privilege: no wildcard actions, no resource-level `*` where scope can be narrowed.
3. Check for cross-environment privilege leakage (dev credentials with production access).
4. Audit role bindings and trust relationships for privilege escalation paths.

### Phase 3: Triage and Report

1. Deduplicate findings across scan types (the same issue may surface from SAST and config audit).
2. Classify each finding by severity (Critical / High / Medium / Low / Informational).
3. Assign ownership based on file/code ownership or team responsibility.
4. Generate a structured report with:
   - Executive summary (total findings by severity)
   - Detailed findings table with remediation guidance
   - Trend comparison against previous scan (new, resolved, persisted)
5. Push findings into the team's issue tracker with appropriate labels and priority.

### Phase 4: Remediation Tracking

1. Block merge on Critical and High findings unless explicitly suppressed with documented justification.
2. Set SLA targets: Critical = 24h, High = 72h, Medium = 1 sprint, Low = backlog.
3. Validate fixes by re-scanning only the affected scope before closing findings.
4. Review and expire suppressions quarterly to prevent permanent hiding of real issues.

## Decision Matrix

| Finding Severity | Action |
|---|---|
| Critical | Block deployment immediately. Remediate or add compensating control within 24 hours. Engage security team for validation. |
| High | Block merge to protected branches. Remediate within 72 hours. Require security reviewer sign-off. |
| Medium | Create tracked issue with sprint-level SLA. Do not block merge but block release if cumulative Medium count exceeds threshold (e.g., 10+). |
| Low | Log and track. Address during scheduled security hardening cycles. No deployment blocker. |
| Informational | Document in security posture report. No action required unless pattern indicates systemic issue. |

### Suppression Decision Matrix

| Suppression Reason | Allowed Duration | Approval Required |
|---|---|---|
| False positive (tool bug) | Permanent (until tool fixed) | Security lead |
| Accepted risk (compensating control exists) | 90 days | Security lead + engineering manager |
| Accepted risk (no compensating control) | 30 days | CISO or delegate |
| Remediation in progress | Until fix merged (max 14 days) | Pull request author |

## Examples

### Example 1: Pre-Merge Security Gate

```
Trigger: PR opened against main branch

1. Agent runs SAST on changed files only (incremental scan).
2. Agent runs dependency scan if lockfile or manifest changed.
3. Agent runs secret detection on diff (not full history).
4. If Critical or High: post review comment, set status to "changes requested".
5. If only Medium/Low: post summary comment, allow merge with acknowledgment.
```

### Example 2: Full Repository Audit

```
Trigger: Scheduled weekly scan or new repository onboarding

1. Agent runs full SAST across all source files.
2. Agent runs full dependency scan including transitive dependencies.
3. Agent scans full git history for secrets.
4. Agent audits all IaC files and Dockerfiles.
5. Agent reviews all IAM roles and service account permissions.
6. Agent generates consolidated report and creates/updates tracking issues.
7. Agent compares against previous scan to highlight trends.
```

### Example 3: Secret Rotation After Detection

```
Trigger: Secret detection finds committed AWS access key

1. Agent flags finding as Critical.
2. Agent identifies the key type and scope from pattern matching.
3. Agent notifies security team for immediate key revocation and rotation.
4. Agent checks git history to determine exposure window (when committed, any force-pushes).
5. Agent recommends adding the secret pattern to pre-commit hooks to prevent recurrence.
6. Agent creates follow-up issue for audit log review of actions taken with compromised key.
```

## Anti-Patterns

- **Ignoring low-severity findings**: Low-severity findings often indicate systemic patterns. A cluster of low findings in input handling may signal a team that lacks sanitization discipline. Track and trend them.

- **Scanning only on deploy**: By the time code reaches deployment, remediation is expensive and slow. Shift scanning left into the developer workflow: IDE, pre-commit, PR gate.

- **Running one scan type only**: SAST alone misses dependency vulnerabilities. Dependency scanning alone misses logic flaws. Secret detection alone misses misconfigurations. Layer all applicable scan types.

- **Treating scan results as pass/fail without context**: A Critical finding in a test fixture with no production data is different from a Critical finding in a payment handler. Always triage with context.

- **Suppressing without documentation**: Every suppression must have a reason, an owner, and an expiry. Undocumented suppressions become permanent blind spots.

- **Scanning but never remediating**: Reports that pile up without action create alert fatigue. Tie findings to SLAs and block merges/deployments to force remediation.

- **Scanning only application code**: Infrastructure-as-code, Dockerfiles, CI/CD pipelines, and build scripts are all attack surfaces. Include them in every scan scope.

- **Trusting scan tools blindly**: All tools have false positives and false negatives. Supplement automated scanning with periodic manual code review for business-logic vulnerabilities that tools cannot detect.
