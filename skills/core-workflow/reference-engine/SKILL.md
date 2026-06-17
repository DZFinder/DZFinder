---
name: reference-engine
description: Universal reference-first system. Before building ANYTHING — code, analysis, simulation, document, test procedure — locate proven references and build on them instead of generating from assumptions. Routes to domain-appropriate reference sources. Applies across ALL domains.
domain: core-workflow
subdomain: research
origin: agentix
tags: [reference-engine, proven-references, build-on-foundation, domain-sources, avoid-assumptions, reference-first]
applies_to:
  - ALL domains
  - ALL agents
version: 1.0.0
---

<EXTREMELY-IMPORTANT>
Before building ANYTHING, locate the best existing reference. NO EXCEPTIONS.

Every domain has thousands of hours of professional work already completed. Leveraging it is not laziness — it is intelligence.
</EXTREMELY-IMPORTANT>

# Reference Engine: Build on Proven Foundations

## Overview

Before building anything — a code module, a battery test procedure, an ECM simulation, a data pipeline, a document template, an API endpoint — find the best existing reference. Extract its patterns. Build on proven foundations, not assumptions.

## The Prime Directive

```
NO BUILDING WITHOUT A REFERENCE
```

If you have not searched for proven references in the domain you are working in, you are disregarding thousands of hours of professional work.

## Reference Routing

```
Task arrives
    |
    Classify domain
    |
    +-- CODE?        -> codebase-research, search-first, framework skills
    +-- DOCUMENT?    -> documentation-lookup, existing templates, style guides
    +-- BATTERY?     -> industry standards, published procedures, existing scripts
    +-- DEVOPS?      -> starter workflows, official docs, existing pipelines
    +-- RESEARCH?    -> published papers, existing analyses, knowledge bases
    +-- PLATFORM?    -> existing configurations, documentation, examples
```

## The Search Protocol

```
BEFORE building anything:

1. CLASSIFY: What domain is this task in?
2. ROUTE: Which reference sources apply? (see Domain Reference Libraries below)
3. SEARCH:
   - Internal: Search codebase for existing implementations
   - External: Search GitHub, documentation, standards, published work
   - Industry: What do domain leaders do for this?
4. EXTRACT: Isolate the patterns that make these references excellent
5. PRESENT: Show the user your references and recommended approach
6. BUILD: Implement using the reference as foundation
```

Skip any step = building from assumptions instead of knowledge.

## Domain Reference Libraries

### CODE References

| What You're Building | Reference Source | Study For |
|---------------------|------------------|-----------|
| REST API | Stripe API, GitHub API | Resource naming, error format, pagination, versioning |
| GraphQL API | GitHub API v4, Shopify Storefront | Schema design, pagination, error handling |
| Webhooks | Stripe Webhooks | Event structure, signing, retry, idempotency |
| Auth system | Auth.js, Auth0 patterns | Session strategy, provider pattern, CSRF |
| Database schema | Domain-specific (see below) | Table relationships, indexing, audit trails |
| State management | XState, Redux patterns | State machines, immutable updates |

### BATTERY References

| What You're Building | Reference Source | Study For |
|---------------------|------------------|-----------|
| Test procedure | IEC 62660, SAE J2464, GB/T standards | Step sequences, C-rates, rest periods, termination criteria |
| ECM simulation | ECM examples, chemistry-specific OCV-SOC lookup tables | Model parameters (R0, R1, C1), OCV curves, validation methods |
| Maccor script | Maccor API docs, existing scripts | Command syntax, safety checks, data logging |
| Cell inventory | Existing schema, industry conventions | Cell ID formats, metadata fields, status tracking |
| Degradation model | Published SEI/growth models | Mathematical formulation, parameter fitting, validation data |
| Performance projection | NASA/PV degradation models | Projection methods, confidence intervals, data requirements |

### DOCUMENT References

| What You're Building | Reference Source | Study For |
|---------------------|------------------|-----------|
| API documentation | Stripe docs, GitHub docs | Structure, examples, language tabs |
| Test report | Industry report templates (UL, TUV) | Sections, data presentation, pass/fail criteria |
| Technical spec | IEEE standards format | Requirements language, traceability |
| README | Best-of-breed GitHub READMEs | Badges, quick start, feature list |
| Runbook | PagerDuty runbook format | Incident response, escalation |

### DEVOPS References

| What You're Building | Reference Source | Study For |
|---------------------|------------------|-----------|
| CI/CD pipeline | GitHub starter workflows | Stages, caching, artifact upload |
| Docker setup | Docker awesome-compose | Multi-service patterns |
| Monitoring | Grafana dashboards | Dashboard templates, alert rules |
| Deployment | Platform-specific starters | Environment config, health checks |

### RESEARCH References

| What You're Building | Reference Source | Study For |
|---------------------|------------------|-----------|
| Literature review | Google Scholar, Semantic Scholar | Search methodology, citation tracking |
| Competitive analysis | Industry reports, public filings | Framework, metrics, presentation |
| Architecture decision | ADR template, arc42 | Decision context, alternatives, consequences |
| Data analysis | Existing notebooks, published analyses | Methodology, visualization, statistical tests |

## Reference Quality Criteria

| Criterion | Weight | What to Check |
|-----------|--------|---------------|
| Production/field usage | High | Is this used in real-world production? |
| Authority | High | Is the source recognized in the domain? |
| Maintenance | High | Is it current and actively maintained? |
| Documentation | Medium | Are patterns documented and explained? |
| Test coverage/validation | Medium | Has it been validated or tested? |
| Simplicity | Medium | Is the pattern minimal and clear? |

## Multi-Reference Cherry-Picking

The best results come from combining references:

```
Example: Building a battery degradation simulation

Reference 1 (ECM simulation with OCV-SOC tables):
  -> Take: Model structure (1RC), chemistry parameters, OCV curves

Reference 2 (Published SEI growth paper):
  -> Take: Mathematical formulation, experimental validation data

Reference 3 (Existing project simulation):
  -> Take: Project-specific conventions, data output format

Result: A simulation built on patterns from 3 validated sources,
each representing months of domain expertise.
```

## Cognitive Traps

| Rationalization | Truth |
|-----------------|-------|
| "I know how to build this" | You know how to build A version. References give you the BEST version. |
| "This is too simple for a reference" | Simple things done wrong compound. A bad test procedure affects every cell. |
| "I'll consult references later" | Research FIRST. Structural decisions made early are hardest to reverse. |
| "The user didn't request research" | They requested quality. References ARE how you deliver quality. |
| "There's no reference for this" | There is always a reference. Adjacent domains, similar patterns, analogous systems. |
| "References slow me down" | Building the wrong thing slows you down MORE. |
| "AI can generate strong patterns" | AI generates plausible patterns. Plausible does not mean field-tested. |

## Guardrails

**Prohibited:**
- Building without searching for existing implementations
- Creating schemas without domain references
- Implementing test procedures without consulting standards
- Writing analysis code without studying established methods
- Choosing architecture without studying reference architectures

**Mandatory:**
- Locate at least 1 reference implementation before building
- Cherry-pick from 2+ sources for complex systems
- Present your references and approach to the user
- Explain WHY you chose specific patterns from specific references

## Connections

- **agentix:activation** — Invokes this during the routing phase
- **agentix:rationale** — Invoked BEFORE reference-engine; validates the WHY
- **agentix:intent-discovery** — Invokes reference-engine during the "what exists?" phase
- **agentix:completion-gate** — Verifies output matches the referenced approach
- **Domain skills** — Reference-engine feeds into domain-specific skill execution
