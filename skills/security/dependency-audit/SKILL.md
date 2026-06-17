---
name: dependency-audit
description: Dependency security auditing to evaluate supply chain risk, enforce license compliance, review transitive dependencies, generate SBOMs, and configure automated dependency management.
domain: security
subdomain: supply-chain
origin: agentix
tags: [dependency-audit, supply-chain, sbom, license-compliance, transitive-dependencies, npm-audit]
tools:
  - lockfile-analyzer
  - license-checker
  - sbom-generator
  - vulnerability-scanner
  - renovate-configurator
---

# Dependency Security Auditing

## When to Activate

- Before adding a new dependency to the project
- On a scheduled cadence (weekly minimum for active projects)
- When a new vulnerability advisory affects a dependency in the project
- Before cutting a release or deploying to production
- During security reviews or compliance audits
- When onboarding a repository that has no dependency management tooling
- After a supply chain attack is reported in the ecosystem

## Workflow

### Phase 1: Lockfile Analysis

1. Identify all lockfiles in the repository (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `Pipfile.lock`, `poetry.lock`, `go.sum`, `Cargo.lock`, `Gemfile.lock`, etc.).
2. Parse each lockfile to build a complete resolved dependency tree:
   - Direct dependencies (declared in `package.json`, `requirements.txt`, `Cargo.toml`, etc.)
   - Transitive dependencies (pulled in by direct dependencies)
   - Version resolution details (why a specific version was chosen, any overrides)
3. Verify lockfile integrity:
   - Lockfile is committed to version control (required for reproducible builds)
   - Lockfile is not stale (matches the manifest — no drift between `package.json` and `package-lock.json`)
   - No unresolved or optional dependencies that might resolve differently on another machine
4. Flag any dependency that resolves from a non-default registry or alternative source.

### Phase 2: Vulnerability Scanning

1. Scan the full resolved dependency tree against vulnerability databases:
   - npm: `npm audit` / `yarn audit` / `pnpm audit`
   - Python: `pip-audit` / `safety check`
   - Go: `govulncheck`
   - Rust: `cargo audit`
   - Java: OWASP Dependency-Check
   - Universal: Snyk, Trivy, Grype
2. For each finding, collect:
   - Vulnerability identifier (CVE, GHSA, OSV)
   - Severity (CVSS score)
   - Affected version range
   - Fixed version (if available)
   - Whether the vulnerable code path is reachable
3. Differentiate between direct and transitive findings:
   - Direct: the project explicitly depends on the vulnerable package
   - Transitive: a dependency of a dependency is vulnerable (harder to remediate, often requires updating the direct dependency)

### Phase 3: License Compliance

1. Resolve the license for every dependency (direct and transitive) using SPDX identifiers where possible.
2. Classify licenses by risk level:
   - **Permissive** (low risk): MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD
   - **Weak Copyleft** (medium risk): LGPL-2.1, LGPL-3.0, MPL-2.0, EPL-1.0
   - **Strong Copyleft** (high risk): GPL-2.0, GPL-3.0, AGPL-3.0
   - **Proprietary/Custom** (review required): Commercial licenses, custom EULAs
   - **Unlicensed** (high risk): No license file or declaration
3. Check against the project's license policy:
   - Are any strong copyleft licenses used? If so, are they in the permitted list and confined to allowed modules?
   - Are any dependencies unlicensed? Flag for legal review.
   - Are proprietary dependencies used with valid entitlements?
4. Generate a license compliance report with any violations or items requiring review.

### Phase 4: Transitive Dependency Review

1. For each direct dependency, enumerate its full transitive tree.
2. Identify transitive dependencies that are:
   - **Surprisingly deep**: More than 3 levels from a direct dependency (indicates complexity and potential maintenance burden)
   - **Duplicated**: Same package resolved at different versions (dependency conflicts, bundle bloat)
   - **High-risk**: Packages with known vulnerabilities, no license, or minimal maintenance
   - **Unmaintained**: No updates in 2+ years, no recent commit activity, unresponsive maintainer
3. Evaluate the necessity of direct dependencies that pull in excessive or risky transitive trees:
   - Can a lighter alternative be used? (e.g., `date-fns` instead of `moment`)
   - Can the dependency be replaced with a few lines of native code?
   - Can the dependency be vendored to control its transitive tree?
4. Document the risk assessment for each flagged transitive dependency.

### Phase 5: SBOM Generation

1. Generate a Software Bill of Materials (SBOM) in a standard format:
   - CycloneDX (preferred for security use cases)
   - SPDX (preferred for license compliance)
2. Include in the SBOM:
   - Component name, version, and supplier
   - License information
   - Vulnerability status at generation time
   - Package URL (purl) for unambiguous identification
   - Hash values for integrity verification
3. Attach the SBOM to:
   - The build artifact or container image
   - The release or deployment record
   - The compliance documentation
4. Regenerate the SBOM on every dependency change (not just releases).

### Phase 6: Automated Dependency Management Configuration

1. Configure automated dependency update tooling (Renovate or Dependabot):
   - **Schedule**: Set update frequency (e.g., weekly on Monday for non-critical, immediate for security)
   - **Grouping**: Group minor/patch updates for the same ecosystem into single PRs to reduce noise
   - **Automerge**: Enable automerge for patch-level updates that pass CI (after initial trust is established)
   - **Rate limiting**: Limit the number of open PRs to avoid overwhelming reviewers
2. Define dependency update policy:
   - Major version updates: always require manual review and approval
   - Minor version updates: group and review weekly
   - Patch version updates: automerge if CI passes (after trust period)
   - Security updates: always immediate, bypass grouping, automerge if CI passes
3. Configure vulnerability remediation rules:
   - Critical/High vulnerabilities: open PR immediately, assign to security champion
   - Medium vulnerabilities: include in next scheduled update batch
   - Low vulnerabilities: group with regular updates
4. Add repository-level configuration for allowed dependency sources and version ranges.

## Decision Matrix

| Risk Level | Criteria | Action | SLA |
|---|---|---|---|
| Critical | Vulnerable dependency with active exploitation, or dependency with no license in a proprietary product | Immediate remediation. Block affected build/deploy. | 24 hours |
| High | Vulnerable dependency (CVSS 7+), strong copyleft license violation, or unmaintained critical dependency | Urgent remediation. Open PR with highest priority. | 72 hours |
| Medium | Vulnerable dependency (CVSS 4-6.9), duplicated transitive dependency, or weak copyleft without policy allowance | Schedule for current or next sprint. | 2 weeks |
| Low | Outdated non-vulnerable dependency, deep transitive tree, or unlicensed permissive-looking package | Include in regular update cycle. | 1 quarter |
| Informational | Newer version available, minor license clarification needed | Track. No immediate action. | No SLA |

### Adding a New Dependency: Decision Matrix

| Factor | Pass | Fail |
|---|---|---|
| Is it actively maintained? (commits in last 6 months) | Proceed to next check | Seek alternative or vendor |
| Does it have a permissive license compatible with the project? | Proceed to next check | Check policy or seek alternative |
| Is the transitive tree reasonable? (< 10 transitive deps for a utility) | Proceed to next check | Seek lighter alternative |
| Are there known vulnerabilities in the current version? | Proceed to next check | Pin to patched version or seek alternative |
| Is it widely adopted? (downloads, stars, used by trusted orgs) | Approve for addition | Additional review required |

All checks must pass or be explicitly waived with documented justification before adding the dependency.

## Examples

### Example 1: Weekly Dependency Audit

```
Trigger: Scheduled Monday morning audit

1. Agent runs npm audit on all Node.js services.
2. Agent runs pip-audit on all Python services.
3. Agent checks for new advisories affecting any declared dependency.
4. Agent identifies:
   - 2 High findings (lodash prototype pollution, express open redirect)
   - 5 Medium findings (various transitive deps)
   - 3 Low findings (outdated versions, no known exploits)
5. Agent opens PRs for High findings with version bumps and test results.
6. Agent groups Medium findings into a single update PR.
7. Agent logs Low findings for the next scheduled update.
8. Agent regenerates SBOMs for all services.
```

### Example 2: Pre-Addition Dependency Review

```
Trigger: Developer requests adding `complex-form-lib` v3.2.0

1. Agent checks maintenance: last commit 45 days ago, releases monthly — PASS.
2. Agent checks license: MIT — PASS.
3. Agent checks transitive tree: 47 transitive dependencies including 3 with known vulnerabilities — FAIL.
4. Agent identifies lighter alternative: `simple-form-lib` v2.1.0, 3 transitive deps, no vulnerabilities, MIT license.
5. Agent recommends `simple-form-lib` and documents the comparison.
6. If developer insists on `complex-form-lib`, agent requires security lead approval and opens tracking issues for the 3 vulnerable transitive dependencies.
```

### Example 3: License Compliance Audit

```
Trigger: Quarterly compliance review

1. Agent resolves licenses for all 342 dependencies across the project.
2. Agent categorizes:
   - 298 permissive (MIT, Apache-2.0, BSD)
   - 31 weak copyleft (LGPL-2.1, MPL-2.0)
   - 2 strong copyleft (GPL-2.0) — in dev dependencies only
   - 11 unlicensed
3. Agent checks policy:
   - Strong copyleft in dev dependencies: ALLOWED (not distributed)
   - Unlicensed: REQUIRES REVIEW
4. Agent creates review tickets for the 11 unlicensed dependencies with maintainer contact info and alternative suggestions.
5. Agent generates SPDX SBOM and attaches to compliance record.
```

## Anti-Patterns

- **Blind auto-update**: Automatically merging all dependency updates without review. A malicious package update (typosquatting, account takeover) could introduce backdoors. Always require CI to pass, and review major version updates manually. Automerge only patch-level updates from trusted sources after an initial trust period.

- **Ignoring dev dependencies**: Dev dependencies run in development, CI, and build environments. A compromised dev dependency can steal source code, inject malicious build artifacts, or exfiltrate environment variables (including secrets). Audit dev dependencies with the same rigor as production dependencies.

- **Pinning without lockfiles**: Pinning exact versions in `package.json` or `requirements.txt` without using a lockfile misses transitive dependency pinning. Always use lockfiles for full reproducibility.

- **No SBOM or dependency inventory**: Without an SBOM, you cannot answer "are we affected by CVE-X?" quickly. You must manually trace dependencies, which is error-prone and slow during incident response. Generate and maintain SBOMs proactively.

- **Allowing arbitrary registries**: Configuring `.npmrc`, `pip.conf`, or equivalent to allow packages from any registry. This enables typosquatting and namespace confusion attacks. Restrict to approved registries and use scoped packages where possible.

- **Treating all outdated packages as security issues**: An outdated package is not automatically a security vulnerability. Conflate the two and you get alert fatigue, leading to ignored alerts when real vulnerabilities appear. Separate vulnerability findings from version freshness tracking.

- **Ignoring dependency deprecation**: Deprecated packages may have known issues, no security patches, or recommended replacements. Treat deprecation as a signal to plan migration, even if no vulnerability exists yet.

- **Auditing only once**: Dependencies change between audits. New vulnerabilities are published daily. A clean audit today does not mean the project is clean next week. Automate continuous monitoring and schedule regular full audits.
