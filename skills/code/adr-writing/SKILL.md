---
name: adr-writing
description: Architecture Decision Records (ADR) documentation for capturing architectural choices and tradeoffs
domain: code
subdomain: architecture
origin: autonomous-sdlc
tags: [adr, architecture-decision, design-decision, decision-record, evaluate-alternatives, technical-choice]
tools:
  - markdown-generator
---

# Architecture Decision Records (ADR)

## When to Activate

Activate when making significant architectural or design decisions that will have long-term impact on the codebase. ADRs create a historical record of why decisions were made, helping future developers understand the context.

## ADR Template

```markdown
# ADR-{number}: {Title}

## Status
{Proposed | Accepted | Deprecated | Superseded}

## Context
What is the issue that we're seeing that is motivating this decision or change?

## Decision
What is the change that we're proposing and/or doing?

## Consequences
What becomes easier or more difficult to do because of this change?

### Positive
- Benefit 1
- Benefit 2

### Negative
- Drawback 1
- Drawback 2

### Risks
- Risk 1 with mitigation
- Risk 2 with mitigation

## Alternatives Considered

### Alternative 1: {Name}
**Pros**: ...
**Cons**: ...
**Why not chosen**: ...

### Alternative 2: {Name}
**Pros**: ...
**Cons**: ...
**Why not chosen**: ...

## References
- Link to relevant docs
- Related ADRs
```

## Examples

### Example 1: Tech Stack Selection

```markdown
# ADR-001: Choose FastAPI over Flask for REST API

## Status
Accepted

## Context
Building a new REST API for user management. Need a Python web framework that supports:
- Async/await for high concurrency
- Automatic OpenAPI documentation
- Built-in data validation
- Modern Python 3.10+ features

## Decision
Use FastAPI as the web framework.

## Consequences

### Positive
- Native async support enables handling 1000+ concurrent requests
- Automatic OpenAPI schema generation saves documentation effort
- Pydantic validation catches errors at request time
- Type hints improve IDE autocomplete and reduce bugs

### Negative
- Smaller ecosystem than Flask
- Team needs to learn async patterns
- Some libraries may not be async-compatible

### Risks
- Risk: Team learning curve for async
  Mitigation: 2-day training session, pair programming
- Risk: Fewer third-party integrations
  Mitigation: Evaluate all required integrations before Phase 5

## Alternatives Considered

### Alternative 1: Flask
**Pros**: Mature, huge ecosystem, team familiarity
**Cons**: No native async, manual OpenAPI docs, verbose validation
**Why not chosen**: Cannot achieve concurrency requirements without complex async wrappers

### Alternative 2: Django REST Framework
**Pros**: Batteries-included, ORM, admin panel
**Cons**: Heavy for a simple API, slower than FastAPI
**Why not chosen**: Too much overhead for our use case

## References
- FastAPI docs: https://fastapi.tiangolo.com
- Benchmark comparison: https://www.techempower.com/benchmarks/
```

### Example 2: Database Choice

```markdown
# ADR-002: Use PostgreSQL over MongoDB

## Status
Accepted

## Context
Need to persist user data with:
- ACID transactions for financial operations
- Complex queries with joins
- Schema validation
- Expected scale: 100K users in year 1

## Decision
Use PostgreSQL as the primary database.

## Consequences

### Positive
- ACID guarantees prevent data corruption
- Rich SQL query capabilities
- JSON support via JSONB for flexible fields
- Battle-tested at scale

### Negative
- Requires schema migrations
- Vertical scaling limits (mitigated by read replicas)

### Risks
- Risk: Migration complexity
  Mitigation: Use Alembic for version-controlled migrations
- Risk: Performance at 1M+ users
  Mitigation: Add read replicas, implement caching

## Alternatives Considered

### Alternative 1: MongoDB
**Pros**: Schema flexibility, horizontal scaling
**Cons**: No ACID across documents, eventual consistency risks
**Why not chosen**: Financial operations require strong consistency

### Alternative 2: MySQL
**Pros**: Similar to PostgreSQL, wide adoption
**Cons**: Inferior JSON support, weaker full-text search
**Why not chosen**: PostgreSQL's JSONB and better indexing provide more future flexibility

## References
- PostgreSQL docs: https://www.postgresql.org/docs/
- Related: ADR-003 (Caching Strategy)
```

## Best Practices

1. **Write ADRs before implementation** — Capture the decision at the time it's made
2. **Keep them concise** — Aim for 1-2 pages max
3. **Focus on "why"** — The code shows "what", ADRs explain "why"
4. **Document alternatives** — Show you considered options
5. **Update status** — Mark as Deprecated when superseded
6. **Link related ADRs** — Build a decision graph
7. **Store with code** — Keep in `docs/adr/` or similar

## When to Write an ADR

Write an ADR for decisions about:
- Tech stack choices (languages, frameworks, databases)
- Architecture patterns (microservices vs monolith)
- API design (REST vs GraphQL, versioning strategy)
- Data storage (SQL vs NoSQL, caching)
- Authentication/authorization approach
- Deployment strategy
- Third-party service selection

## Integration with SDLC Workflow

ADRs are generated during **Phase 3: Architecture** and **Phase 4: Design**. The SDLC workflow automatically:
1. Identifies decision points from requirements
2. Evaluates alternatives
3. Generates ADR markdown
4. Saves to `docs/adr/`
5. Links ADRs in architecture diagrams
