---
name: changelog-generation
description: Generate changelogs and release notes from conventional commits, with structured sections for features, fixes, breaking changes, and semantic versioning guidance.
domain: documentation
subdomain: release-notes
origin: agentix
tags: [changelog, release-notes, conventional-commits, semantic-versioning, breaking-changes, version-history]
tools:
  - file-read
  - file-write
  - git-log
  - git-diff
---

# Changelog Generation

## When to Activate

- Preparing a new release and need changelog entries
- Generating release notes from commit history
- Auditing commit messages for conventional commit compliance
- Documenting breaking changes for consumers
- Maintaining a version history for a library or service
- Creating "what's new" summaries for stakeholders

## Workflow

1. **Collect commits** — Gather commits since the last release using `git log <last-tag>..HEAD`.
2. **Classify commits** — Parse conventional commit prefixes (`feat`, `fix`, `refactor`, `docs`, `chore`, `perf`, `test`, `build`, `ci`) and breaking change indicators (`!` or `BREAKING CHANGE` footer).
3. **Determine version bump** — Apply semantic versioning rules:
   - `BREAKING CHANGE` or `feat!` → major
   - `feat` → minor
   - `fix` → patch
4. **Group entries** — Organize commits into changelog sections by type.
5. **Write human-readable summaries** — Rewrite commit subjects into consumer-facing language. Focus on impact, not implementation.
6. **Document breaking changes** — For each breaking change, provide: what changed, migration path, and code examples.
7. **Assemble release notes** — Combine sections into a structured release document.
8. **Update CHANGELOG.md** — Prepend the new release entry to the changelog file following Keep a Changelog format.

## Decision Matrix

| Change Type | Changelog Section | Version Impact | Consumer Action |
|---|---|---|---|
| `feat!` / `BREAKING CHANGE` | **Breaking Changes** | Major | Must update; migration required |
| `feat` | **Features** | Minor | Opt-in; new capabilities |
| `fix` | **Bug Fixes** | Patch | Update recommended; no API change |
| `perf` | **Performance** | Patch | Update for improvements |
| `refactor` | *(omit unless public API changed)* | Patch if public API changed | Only if exported symbols changed |
| `deps` | **Dependencies** | Patch/Major | Review for security patches |
| `docs` | *(omit from consumer changelog)* | None | No action |
| `chore` / `ci` / `test` / `build` | *(omit from consumer changelog)* | None | No action |

## Examples

### Conventional Commit Messages

```
feat(auth)!: change token format from JWT to Paseto

BREAKING CHANGE: Token format has changed from JWT to Paseto v4.
All existing tokens will be invalidated. Clients must re-authenticate.

Migration: Update auth middleware to verify Paseto tokens.
See docs/migration/v3.md for step-by-step guide.
```

```
fix(pagination): correct off-by-one error in cursor calculation

The cursor-based pagination skipped the first result when
using a non-null cursor. This patch aligns the decode logic
with the encode logic.
```

```
feat(api): add rate limiting headers to all responses

X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset
are now included in every API response.
```

### CHANGELOG.md Entry

```markdown
## [3.0.0] - 2025-03-20

### Breaking Changes

- **auth**: Changed token format from JWT to Paseto v4. All existing
  sessions are invalidated. Clients must update auth middleware.
  Migration guide: `docs/migration/v3.md`.

### Features

- **api**: Added rate limiting headers (`X-RateLimit-Limit`,
  `X-RateLimit-Remaining`, `X-RateLimit-Reset`) to all responses.

### Bug Fixes

- **pagination**: Fixed cursor-based pagination skipping the first
  result when a non-null cursor was provided.

### Dependencies

- Updated `tokio` from 1.35 to 1.40 (security patch for CVE-2025-XXXX).
```

### Release Notes Template

```markdown
# Release v3.0.0

## Upgrade Notice

This release contains breaking changes. Read the migration guide
before upgrading.

## What's New

- Rate limiting headers on every API response.

## Breaking Changes

- Token format changed from JWT to Paseto v4.
  - **Impact**: All existing tokens invalidated.
  - **Action**: Update auth middleware. See migration guide.

## Bug Fixes

- Pagination no longer skips results.

## Full Changelog

https://github.com/org/repo/compare/v2.5.0...v3.0.0
```

## Anti-Patterns

- **Mixing features and fixes in one section** — Consumers need to quickly identify what's new vs. what's fixed. Separate sections reduce scanning time and signal version impact.
- **No breaking change callouts** — A breaking change buried in a "Features" section causes production incidents. Always surface breaking changes at the top with explicit migration guidance.
- **Copy-pasting commit messages verbatim** — Raw commit messages are developer-oriented. Changelog entries should be consumer-facing, describing impact not implementation.
- **Omitting migration guidance** — Stating "API changed" without showing before/after code leaves consumers stranded. Always include concrete migration steps and examples.
- **Including internal changes** — `chore`, `ci`, `test`, and internal `refactor` commits add noise. Omit them unless they affect the public API.
- **Ungrouped flat lists** — A bulleted list of 50 commits is unreadable. Group by type and scope to make the changelog scannable.
