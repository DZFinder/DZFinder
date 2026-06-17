---
name: architecture-decision-records
description: Architecture Decision Records workflow for documenting, tracking, and indexing technical decisions
domain: research
subdomain: decisions
origin: agentix
tags: [adr, architecture-decision, design-decision, technical-choice, decision-tracking, decision-index]
tools:
  - glob
  - grep
  - read
  - write
---

# Architecture Decision Records

## When to Activate

Activate when a technical decision has been made or is being considered that affects system structure, technology choices, data flow, security posture, or team conventions. Any decision that other team members need to understand, that has non-trivial consequences, or that may be revisited in the future should be recorded as an ADR. If the decision affects more than one file or one developer, write an ADR.

## Workflow

1. **ADR Format**
   - Use a consistent, structured format for all records
   - Standard sections: Title, Status, Context, Decision, Consequences, Alternatives Considered
   - Number ADRs sequentially (ADR-001, ADR-002, ...) for unambiguous reference
   - Store ADRs in a dedicated directory (e.g., `docs/adr/` or `adr/`)

2. **Decision Context**
   - Describe the forces at play: technical constraints, business requirements, team capabilities
   - State the problem or opportunity that necessitates a decision
   - Document the relevant non-negotiable constraints
   - Capture the decision drivers and their relative importance

3. **Consequences Documentation**
   - List positive outcomes: what the decision enables or simplifies
   - List negative outcomes: what the decision restricts or complicates
   - Document risks introduced by the decision
   - Note any follow-up actions required as a result of the decision

4. **Status Tracking**
   - Use clear status values: Proposed → Accepted → Deprecated → Superseded
   - When an ADR is superseded, reference the new ADR number
   - When an ADR is deprecated, document the reason and timeline
   - Never delete ADRs; they are a historical record even when no longer active

5. **ADR Indexing**
   - Maintain an index file (ADR-000.md) listing all ADRs with title, status, and date
   - Tag ADRs by category (data, infrastructure, API, security, process) for filtering
   - Cross-reference related ADRs within each record
   - Periodically review the index for decisions that may need revisiting

## Decision Matrix

| Decision Impact | ADR Detail Level | Sections | Review Requirement | Example |
|---|---|---|---|---|
| Localized (single module) | Brief | Context, Decision, Consequences | Author only | Choice of local caching strategy |
| Component-level (multiple modules) | Standard | Full format with alternatives | 1-2 peers | Choice of validation library |
| System-level (cross-cutting) | Detailed | Full format + risk analysis + migration plan | Team review | Choice of database technology |
| Strategic (org-wide) | Comprehensive | Full format + business alignment + rollback plan | Stakeholder sign-off | Move to microservices architecture |

## Examples

### Example 1: Choosing a database (System-level ADR)
```markdown
# ADR-005: Use PostgreSQL as Primary Database

## Status: Accepted

## Context
We need a relational database for the core domain. Requirements: ACID compliance,
complex queries, JSON support for flexible schemas, strong community ecosystem.
Team has existing PostgreSQL experience.

## Decision
Use PostgreSQL 15+ as the primary data store for all domain entities.

## Alternatives Considered
- MySQL: Weaker JSON support, less expressive query language
- MongoDB: No ACID guarantees for multi-document transactions at time of evaluation
- CockroachDB: Higher operational complexity, team lacks experience

## Consequences
+ Rich query capabilities, mature tooling, team velocity
+ JSON columns provide schema flexibility where needed
- Operational overhead for replication and backup
- Vertical scaling limits may require sharding strategy later

## Follow-up
Define schema migration strategy (ADR-006)
```

### Example 2: Deprecating an ADR
```markdown
# ADR-003: Use REST for Internal Services

## Status: Superseded by ADR-012

## Supersession Reason
Adoption of gRPC for internal service communication (ADR-012) due to
performance requirements discovered during load testing in Q3.

## Migration Timeline
REST endpoints will be maintained for 6 months after gRPC migration completes.
```

### Example 3: Brief ADR for a localized decision
```markdown
# ADR-008: Use Zod for Runtime Validation

## Status: Accepted

## Context
Need runtime input validation at API boundaries. TypeScript types are compile-time only.

## Decision
Adopt Zod as the runtime validation library.

## Consequences
+ Shared schemas between validation and type inference
+ Small bundle size, good TypeScript integration
- One additional dependency
```

## Anti-Patterns

- **Undocumented decisions**: Making architecture choices without recording them, leading to tribal knowledge and confusion when the original context is forgotten.
- **No status tracking**: Failing to mark ADRs as superseded or deprecated, causing teams to follow outdated decisions.
- **Ignoring reversibility**: Not documenting what it would take to reverse a decision. Every ADR should consider the reversibility cost.
- **ADR as approval gate**: Using ADRs as bureaucratic approval processes rather than decision documentation. ADRs record decisions; they do not replace discussion.
- **Vague consequences**: Listing consequences that are too generic to be useful ("may have performance impact"). Be specific and measurable where possible.
- **Missing alternatives**: Documenting only the chosen option without recording what was considered and why alternatives were rejected. This is critical for future re-evaluation.
