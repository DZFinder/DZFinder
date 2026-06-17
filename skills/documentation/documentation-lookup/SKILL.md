---
name: documentation-lookup
description: Research and retrieve documentation, API references, and usage guides for libraries, frameworks, and services with version-aware and source-verified strategies.
domain: documentation
subdomain: retrieval
origin: agentix
tags: [documentation-lookup, api-reference, version-aware, source-verified, find-docs, library-docs]
tools:
  - web-fetch
  - file-search
  - file-read
---

# Documentation Lookup

## When to Activate

- Looking up how to use a library, framework, or service
- Finding API references for a specific function or endpoint
- Verifying correct usage patterns before writing code
- Checking compatibility between a library version and a feature
- Extracting code examples from official documentation
- Resolving "how do I..." questions that require external reference

## Workflow

1. **Identify the query** — Determine the specific library, version, function, or concept to look up. Note the exact package name and version constraint.
2. **Search official sources first** — Prioritize official documentation over blog posts, Stack Overflow, or AI-generated summaries.
3. **Pin the version** — Always look up documentation for the exact version in use. Default search results often show the latest (unstable) version.
4. **Extract and verify** — Copy code examples and API signatures, then verify them against the installed version's actual exports or type definitions.
5. **Check compatibility** — Confirm that the feature exists in the target version and that no deprecation warnings apply.
6. **Cross-reference** — When official docs are ambiguous, cross-check against source code, type definitions, or changelogs.
7. **Record findings** — Note the source URL, version, and date accessed to enable future verification.

## Decision Matrix

| Query Type | Primary Source | Verification Source | Notes |
|---|---|---|---|
| Library API reference | Official docs site (e.g., docs.python.org, docs.rs) | Local type stubs / `.d.ts` / header files | Version-pin the URL |
| Framework usage guide | Official tutorial / guide | Source code examples in repo | Prefer guides over blog posts |
| Package function signature | Official API docs | Local `node_modules` types or source | Check actual exports if unsure |
| Configuration options | Official config reference | Default config file in repo | Defaults may differ by version |
| Error / exception meaning | Official error code reference | Source code where error is thrown | Messages may evolve |
| CLI command usage | `--help` output or man page | Source code argument parser | Most reliable for exact flags |
| Protocol specification | IETF RFC / W3C spec | Implementation source | Spec may differ from implementation |
| Cloud service API | Provider docs (AWS, Azure, GCP) | SDK type definitions | Check region availability |
| Deprecated feature | Official migration guide | Changelog for the version | Confirm deprecation timeline |

## Examples

### Version-Pinned Lookup

```
Query: "How to use createServer in Node.js 18?"

Search: site:nodejs.org createServer version:18
URL:    https://nodejs.org/docs/v18.19.0/api/http.html#httpcreateserveroptions-requestlistener

Verified against: node_modules/@types/node/index.d.ts (v18.x types)
```

### Compatibility Verification

```
Query: "Does React 18 support useSyncExternalStore?"

1. Check React 18 changelog — feature was added in 18.0.
2. Verify in local types: grep "useSyncExternalStore" node_modules/@types/react/index.d.ts
3. Confirm it is exported and not marked @deprecated.
4. Result: Available in React 18+. Safe to use.
```

### Multi-Source Cross-Reference

```
Query: "What is the max payload size for AWS SQS SendMessage?"

1. AWS docs: 256 KB (confirmed).
2. SDK source: Validation throws if payload exceeds 262144 bytes.
3. Cross-check: 256 * 1024 = 262144. Consistent.
4. Note: This is the total message body, not including attributes.
```

### Search Strategy for Ambiguous Queries

```
Query: "How to configure retries in the HTTP client?"

1. Identify the HTTP client: axios v1.6.
2. Official docs: axios does not have built-in retry.
3. Changelog: No retry feature added.
4. Ecosystem: axios-retry is the standard plugin.
5. Lookup axios-retry docs for configuration.
6. Result: Use axios-retry with interceptor-based setup.
```

## Anti-Patterns

- **Relying on outdated documentation** — Blog posts from 2020 may reference APIs removed in later versions. Always check the publication date and target version.
- **Ignoring version differences** — Using docs for "latest" when the project pins an older version leads to non-existent APIs or changed behavior. Always version-pin lookups.
- **Copying code without understanding** — Pasting examples from docs without understanding the constraints, side effects, or prerequisites introduces subtle bugs. Read surrounding documentation.
- **Trusting single-source information** — One blog post or answer is not verification. Cross-reference with official docs, source code, or type definitions.
- **Skipping changelogs** — A feature may have been deprecated or its behavior changed. Reviewing the changelog between versions prevents surprises.
- **Using AI-generated summaries as ground truth** — Generated summaries can hallucinate APIs or blend version behaviors. Always verify against primary sources.
