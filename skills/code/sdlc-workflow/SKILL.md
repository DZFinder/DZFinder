---
name: sdlc-workflow
description: Full Software Development Lifecycle workflow — from spec to production-ready code with tests, security, and deployment
domain: code
subdomain: lifecycle
origin: agentix
tags: [sdlc, full-lifecycle, end-to-end, production-ready, spec-to-deploy, software-lifecycle]
tools:
  - quality-gate
  - rarv-cycle
  - continuity-manager
---

# SDLC Workflow — Complete Development Lifecycle

## When to Activate

Activate when the user requests a complete feature implementation from specification to production deployment. This skill orchestrates the full software development lifecycle with built-in quality gates and phase transitions.

## 11-Phase Workflow

### Phase 1: Product — Requirements Analysis

**Goal**: Transform raw user input into structured, testable requirements

**Tasks**:
1. Parse user specification (JIRA story, PRD, or natural language)
2. Extract functional and non-functional requirements
3. Generate Given/When/Then acceptance criteria
4. Identify risks and assumptions
5. Document open questions

**Artifacts**:
- `requirements.md` — Structured requirements
- `acceptance-criteria.md` — Testable criteria
- `risks.md` — Risk register with mitigations

**Quality Gate**: All requirements mapped to acceptance criteria, no ambiguous specs

---

### Phase 2: Story-Tasks — Task Decomposition

**Goal**: Break requirements into implement able tasks with dependencies

**Tasks**:
1. Decompose requirements into user stories
2. Break stories into atomic development tasks
3. Build dependency graph (DAG)
4. Identify critical path
5. Estimate task complexity

**Artifacts**:
- `stories.md` — User stories
- `tasks.md` — Implementation tasks
- `dependencies.md` — Task dependency graph

**Quality Gate**: All tasks are atomic, dependencies are acyclic, estimates provided

---

### Phase 3: Architecture — System Design

**Goal**: Design high-level system structure and tech stack

**Tasks**:
1. Recommend technology stack based on requirements
2. Design system architecture (monolith/microservices/serverless)
3. Evaluate alternative solutions
4. Write Architecture Decision Records (ADRs)
5. Document tradeoffs

**Artifacts**:
- `adr/001-tech-stack.md` — Tech stack ADR
- `adr/002-architecture-style.md` — Architecture style ADR
- `architecture-diagram.md` — System diagram

**Quality Gate**: Tech stack justified, ADRs complete, architecture addresses all NFRs

---

### Phase 4: Design — Interface & Data Modeling

**Goal**: Design interfaces, data models, and integration contracts

**Tasks**:
1. Design API/CLI/UI interfaces
2. Design data models (database schemas, state machines)
3. Plan external integrations
4. Evaluate non-functional requirements (perf, security, scalability)

**Artifacts**:
- `api-spec.yaml` — OpenAPI or similar
- `data-model.md` — Schema definitions
- `integrations.md` — External dependencies

**Quality Gate**: All interfaces documented, data models normalized, NFRs addressed

---

### Phase 5: Development — Implementation

**Goal**: Generate production-quality code

**Tasks**:
1. Analyze existing codebase patterns
2. Generate code following established conventions
3. Implement error handling and logging
4. Refactor for clarity and maintainability
5. Document code with inline comments

**Artifacts**:
- Source code files
- `CHANGELOG.md` updates
- Inline documentation

**Quality Gate**: Code compiles, follows conventions, no placeholder code

---

### Phase 6: Testing — Test Suite Generation

**Goal**: Achieve comprehensive test coverage

**Tasks**:
1. Generate unit tests (target ≥80% coverage)
2. Generate integration tests
3. Map tests to acceptance criteria (regression suite)
4. Generate test data fixtures

**Artifacts**:
- Unit test files
- Integration test files
- Test fixtures
- `coverage-report.md`

**Quality Gate**: Coverage ≥80%, all acceptance criteria have tests

---

### Phase 7: Security — Vulnerability Scanning

**Goal**: Identify and fix security issues

**Tasks**:
1. Scan for hardcoded secrets
2. Audit dependencies for CVEs
3. OWASP Top 10 review
4. Security policy compliance check

**Artifacts**:
- `security-report.md` — Vulnerability findings
- `dependency-audit.md` — CVE scan results

**Quality Gate**: Zero critical vulnerabilities, all secrets externalized

---

### Phase 8: Review — Code Quality Assessment

**Goal**: Ensure maintainability and performance

**Tasks**:
1. Code review (SOLID, DRY, best practices)
2. Maintainability review (complexity, readability)
3. Performance review (bottlenecks, optimization)

**Artifacts**:
- `code-review.md` — Review findings
- `performance-analysis.md` — Perf recommendations

**Quality Gate**: 3 blind reviewers approve, no critical issues

---

### Phase 9: DevOps — CI/CD Configuration

**Goal**: Automate build, test, deploy

**Tasks**:
1. Generate CI/CD pipeline config
2. Configure deployment environments
3. Set up monitoring and logging
4. Document deployment process

**Artifacts**:
- `.github/workflows/ci.yml` or equivalent
- `deployment.md` — Deployment guide
- Infrastructure as Code files

**Quality Gate**: Pipeline runs successfully, deployment documented

---

### Phase 10: Observability — Monitoring Setup

**Goal**: Enable production visibility

**Tasks**:
1. Define SLOs/SLIs
2. Configure alerts
3. Set up dashboards
4. Document runbooks

**Artifacts**:
- `slo.md` — Service Level Objectives
- `alerts.yml` — Alert definitions
- `runbook.md` — Incident response guide

**Quality Gate**: Alerts configured, SLOs defined, runbooks complete

---

### Phase 11: Completion — Final Validation

**Goal**: Verify all acceptance criteria met

**Tasks**:
1. Run full test suite
2. Verify all quality gates passed
3. Check all artifacts generated
4. Update documentation
5. Prepare handoff

**Artifacts**:
- `completion-report.md` — Final summary
- Updated `CONTINUITY.md`

**Quality Gate**: All 10 previous gates passed, acceptance criteria verified

---

## Execution Pattern

Use the **RARV Cycle** for each phase:

1. **REASON**: Read CONTINUITY.md, identify current phase, determine next action
2. **ACT**: Execute phase tasks, generate artifacts
3. **REFLECT**: Evaluate outputs against phase goals
4. **VERIFY**: Run quality gate

If quality gate fails:
- Capture errors
- Analyze root cause
- Update learnings
- Retry (max 3 attempts)

## Quality Gates

Each phase has a **blind review gate** with 3 independent reviewers:
- Reviewer 1: Correctness Specialist
- Reviewer 2: Maintainability Specialist
- Reviewer 3: Security & Performance Specialist

Gate criteria:
- Minimum score: 75/100
- Max critical issues: 0
- Max major issues: 2

## Continuity

After each phase:
1. Update `.agentix/CONTINUITY.md` with:
   - Completed phase
   - Generated artifacts
   - Decisions made
   - Open questions
2. Save state for cross-session persistence

## Complexity-Based Adaptation

- **Simple** (< 5 requirements): Skip Architecture, Design phases
- **Medium** (5-15 requirements): Execute all core phases
- **Complex** (15-50 requirements): Add extended review, multiple iterations
- **Enterprise** (50+ requirements): Full workflow + governance checkpoints

## Example Usage

**User**: "Build a REST API for user registration with email/password, including tests and CI/CD"

**Agent Response**:
```
Starting SDLC Workflow...

Phase 1/11: Product — Requirements Analysis
✓ Parsed specification
✓ Identified 3 functional requirements:
  - User registration endpoint
  - Email validation
  - Password hashing
✓ Generated acceptance criteria
✓ Risk: Email deliverability — Mitigation: Use SendGrid
✓ Quality Gate PASSED (Score: 85/100)

Phase 2/11: Story-Tasks — Task Decomposition
✓ Created 5 user stories
✓ Decomposed into 12 tasks
✓ Built dependency graph
✓ Critical path: User model → Registration endpoint → Tests
✓ Quality Gate PASSED (Score: 90/100)

...
(continues through all 11 phases)
```

## Anti-Patterns

- **Skipping quality gates**: Never bypass gates — they catch real issues
- **Generic code comments**: Be specific about why, not just what
- **Incomplete artifacts**: Every phase must produce its required outputs
- **No decision documentation**: Always write ADRs for architectural choices

## Integration with AgentiX

This skill works seamlessly with:
- `ContinuityManager` for session persistence
- `QualityGate` for blind review
- `RARVCycle` for structured execution
- `CodeAgent` for implementation
- Skill injection system for domain expertise
