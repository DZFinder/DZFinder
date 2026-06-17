---
name: code-documentation
description: Apply best practices for documenting source code including function docs, architecture overviews, READMEs, decision logs, and inline comments.
domain: documentation
subdomain: inline-docs
origin: agentix
tags: [code-documentation, jsdoc, docstring, readme, architecture-overview, inline-comments]
tools:
  - file-read
  - file-write
  - file-search
  - file-glob
---

# Code Documentation

## When to Activate

- Adding or updating function/method documentation (JSDoc, docstrings, XML docs)
- Writing or restructuring a README
- Creating architecture or design decision documentation
- Adding inline comments to clarify non-obvious logic
- Building a decision log for significant technical choices
- Onboarding new contributors who need codebase orientation

## Workflow

1. **Assess what needs documentation** — Identify undocumented public APIs, complex logic, architectural decisions, and missing READMEs.
2. **Choose documentation type** — Use the decision matrix below to match each code element to the appropriate documentation form.
3. **Document the "why", not the "what"** — Code tells what; documentation tells why. Focus on intent, constraints, trade-offs, and invariants.
4. **Follow language conventions** — Use the idiomatic doc format for the language (JSDoc for JS/TS, docstrings for Python, XML docs for C#, etc.).
5. **Keep docs close to code** — Prefer co-located documentation (function docs, inline comments) over separate documents for implementation details.
6. **Structure READMEs consistently** — Use a standard README template covering purpose, setup, usage, architecture, and contributing.
7. **Maintain a decision log** — Record significant technical decisions with context, alternatives considered, and rationale.
8. **Review for staleness** — When modifying code, update associated documentation. Remove comments that contradict the code.

## Decision Matrix

| Code Element | Documentation Type | Placement | Detail Level |
|---|---|---|---|
| Public function/method | Docstring / JSDoc | Directly above definition | Parameters, return value, exceptions, example usage |
| Private helper | Brief comment or docstring | Above definition | One-line purpose if non-obvious |
| Complex algorithm | Inline comments | Within the logic | Key steps, invariants, edge cases |
| Module / package | Module docstring + README | Top of file / package root | Purpose, key concepts, public API summary |
| Architecture | Architecture Decision Record (ADR) | `docs/adr/` or `decisions/` | Context, decision, consequences, alternatives |
| Configuration | Inline comments + README section | In config file | What each option does, valid values, defaults |
| Type / Interface | Doc comment | Above type definition | Purpose, field descriptions, invariants |
| Workaround / hack | Inline comment | At the site of the hack | Why it exists, link to issue, when to remove |
| Error handling | Comment at catch/handle site | At the handler | Expected failure modes, recovery strategy |
| README | Structured markdown | Repository or package root | Purpose, setup, usage, architecture, contributing |

## Examples

### Function Documentation (Python)

```python
def compute_hash(data: bytes, algorithm: str = "sha256") -> str:
    """Compute a hexadecimal hash of the given data.

    Uses the specified algorithm to hash the input. Falls back to
    sha256 if the algorithm is unavailable on the platform.

    Args:
        data: Raw bytes to hash.
        algorithm: Hash algorithm name (e.g. "sha256", "blake2b").

    Returns:
        Hex-encoded digest string.

    Raises:
        ValueError: If the algorithm is not supported.
    """
```

### Function Documentation (TypeScript)

```typescript
/**
 * Retries a function with exponential backoff.
 *
 * @param fn - The async function to retry.
 * @param maxAttempts - Maximum number of attempts (default: 3).
 * @param baseDelayMs - Initial delay in ms, doubled each retry.
 * @returns The result of the successful call.
 * @throws The last error if all attempts fail.
 *
 * @example
 * const data = await retry(() => fetch(url), 5, 1000);
 */
```

### README Template

```markdown
# Project Name

Brief description of what this project does and why it exists.

## Setup

Prerequisites and installation steps.

## Usage

Basic usage examples.

## Architecture

High-level design, key modules, and data flow.

## Contributing

Guidelines for contributors.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2025-01-10 | Use event sourcing | Audit trail requirement |
```

### Architecture Decision Record

```markdown
# ADR-001: Use PostgreSQL for event store

## Context
We need durable, ordered storage for domain events with transactional outbox support.

## Decision
Use PostgreSQL with the outbox pattern instead of a dedicated event store.

## Alternatives Considered
- EventStoreDB: Adds operational complexity for our scale.
- Kafka: Not a store; would need compaction and external indexing.

## Consequences
- Simpler ops; one fewer system to manage.
- Must handle event schema evolution carefully.
- Scaling beyond single-partition writes requires sharding strategy.
```

## Anti-Patterns

- **Documenting "what" instead of "why"** — `// increment counter` on `count += 1` is noise. Document the business reason: `// Track failed attempts for rate limiting`.
- **Over-documenting trivial code** — Getters, setters, simple assignments, and self-explanatory one-liners do not need docstrings. Trust the reader.
- **Stale comments** — Comments that contradict the current code are worse than no comments. When changing code, update or remove the associated comment.
- **Documentation separate from code** — A wiki page describing a function that lives 500 directories away will drift. Keep docs co-located.
- **Vague or generic descriptions** — "This function processes data" tells nothing. Be specific: "Normalizes Unicode input to NFC form and strips zero-width characters."
- **Commented-out code** — Remove dead code; rely on version control. Comments like `// old logic` add confusion.
