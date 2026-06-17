---
name: search-first
description: Search-first development approach that ensures existing solutions are discovered before building new ones
domain: research
subdomain: discovery
origin: agentix
tags: [search-first, existing-solutions, avoid-reinvention, look-up, find-existing, prior-art]
tools:
  - web_search
  - web_fetch
  - grep
  - glob
  - read
---

# Search-First Development

## When to Activate

Activate before implementing any non-trivial solution. The search-first principle ensures that existing solutions, patterns, and knowledge are leveraged before investing effort in building from scratch. This applies to every development task: writing a function, choosing an architecture, fixing a bug, or adopting a convention. If the task involves creating something, search first.

## Workflow

1. **Pre-Implementation Search**
   - Before writing any code, search for existing implementations
   - Query the codebase for similar patterns, utilities, or abstractions
   - Search external resources for established solutions to the problem
   - Document search queries and results for traceability

2. **Documentation Lookup**
   - Check official documentation for the relevant framework, library, or platform
   - Review API references for built-in capabilities that address the need
   - Consult style guides and conventions that apply to the codebase
   - Look for changelog entries that may indicate relevant recent additions

3. **Codebase Search**
   - Search for existing functions, classes, or modules that solve the same or similar problem
   - Identify patterns already established in the codebase that should be followed
   - Check for utility libraries or shared modules that could be extended
   - Look for TODO or FIXME comments that may relate to the current task

4. **Package Discovery**
   - Search package registries for well-maintained libraries that solve the problem
   - Evaluate candidates by: maintenance activity, adoption metrics, license compatibility, bundle size
   - Compare multiple options rather than settling on the first result
   - Check for security advisories against candidate packages

5. **Pattern Matching**
   - Identify the abstract problem category (caching, validation, state management, etc.)
   - Search for established design patterns that address the category
   - Map the pattern to the specific context and constraints
   - Verify the pattern fits before adopting; adapt rather than force-fit

## Decision Matrix

| Search Result | Action | Rationale |
|---|---|---|
| Exact match exists in codebase | **Adopt** | Reuse existing code; avoid duplication |
| Close match exists in codebase | **Adapt** | Extend or generalize existing solution |
| No match in codebase, robust external package found | **Adopt + Integrate** | Leverage community-maintained solution |
| Partial external solution exists | **Adapt + Extend** | Use as foundation, fill gaps with custom code |
| No adequate solution exists anywhere | **Build** | Only build when truly novel; document why |

## Examples

### Example 1: Implementing date formatting
```
Impulse: Write a custom date formatter
Search: Discover date-fns/format already in package.json
Result: ADOPT — use the existing dependency, consistent with codebase
```

### Example 2: Adding retry logic to HTTP calls
```
Impulse: Write a retry wrapper from scratch
Search codebase: Find retryWithBackoff utility in src/utils/
Search packages: Discover axios-retry with wide adoption
Result: ADOPT existing utility — already tested, already imported elsewhere
```

### Example 3: Building a custom state machine
```
Impulse: Implement state machine from scratch
Search packages: Find XState (well-maintained, widely adopted)
Search codebase: No existing state machine usage
Result: ADOPT + INTEGRATE — XState covers the use case with better edge case handling
```

### Example 4: Domain-specific business rule
```
Impulse: Search for existing implementation
Search codebase: No match
Search packages: No relevant package
Result: BUILD — novel domain logic; document why no existing solution applies
```

## Anti-Patterns

- **Implementing without searching**: Writing code before checking if a solution already exists. Always search first.
- **NIH syndrome (Not Invented Here)**: Rejecting external solutions out of preference for self-built alternatives. Evaluate objectively.
- **Ignoring existing solutions**: Finding a match but choosing to rebuild anyway without documented justification.
- **Shallow search**: Running a single query and concluding nothing exists. Use multiple search terms and approaches.
- **Blind adoption**: Adopting the first result without evaluating quality, maintenance, or compatibility. Always assess candidates.
- **Copy-paste without understanding**: Pasting found code without understanding how it works or whether it fits the context.
