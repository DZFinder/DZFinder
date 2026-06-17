# Git Workflow & Collaboration Rules

## Conventional Commits

MUST use the Conventional Commits format for all commit messages:

```
type(scope): description
```

### Types

| Type | Purpose |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `refactor` | Code restructuring with no behavior change |
| `docs` | Documentation only |
| `test` | Adding or updating tests |
| `chore` | Build, tooling, or dependency changes |
| `perf` | Performance improvement |
| `ci` | CI/CD configuration changes |

### Rules

- MUST use lowercase for the description.
- MUST keep the description under 72 characters.
- MUST use imperative mood ("add feature", not "added feature" or "adds feature").
- MUST add a body for non-trivial commits explaining the "why".

### WRONG

```text
fixed stuff
Added new login page
WIP
update
Merge branch 'main' into feature-x
```

### CORRECT

```text
feat(auth): add password reset flow
fix(cart): prevent negative quantity on item removal
refactor(payments): extract charge logic into payment service
docs(api): update authentication endpoint examples
```

---

## Branch Naming

MUST prefix branches with a category followed by a slash and a short descriptive name:

| Prefix | Purpose |
|---|---|
| `feat/` | New feature development |
| `fix/` | Bug fix |
| `refactor/` | Code refactoring |
| `docs/` | Documentation updates |
| `test/` | Test additions or updates |
| `chore/` | Maintenance tasks |

### Rules

- MUST use kebab-case for the descriptive part.
- MUST reference an issue number when applicable.
- NEVER use your name or initials in the branch name.

### WRONG

```text
my-branch
johns-fixes
feature
bug-fix-2
update-stuff
```

### CORRECT

```text
feat/password-reset
fix/cart-negative-quantity
refactor/extract-payment-service
docs/api-authentication
test/checkout-integration
chore/upgrade-framework-v3
feat/#142-user-avatars
```

---

## Pull Request Workflow

MUST follow this workflow for all changes:

```
1. Create branch from latest main
2. Implement changes (follow TDD)
3. Run all tests locally
4. Push branch and create PR
5. Address review feedback
6. Obtain approval from at least one reviewer
7. Squash-merge into main
```

### PR Description MUST Include

- **What** — What does this PR change?
- **Why** — Why is this change needed? Link to issue or describe the problem.
- **How** — How was it tested? List test scenarios or reference test cases.
- **Screenshots/Demo** — For UI changes, include before/after screenshots.

### Rules

- MUST keep PRs small and focused — under 400 lines of changed code is ideal.
- MUST resolve all review comments before merging, even if just acknowledging.
- MUST NOT merge your own PR without at least one approval.
- MUST rebase on main before merging to avoid merge commits.

---

## Commit Hygiene

- MUST make **atomic commits** — each commit represents one logical change.
- NEVER mix unrelated changes in a single commit (e.g., a feature + a refactor).
- NEVER commit commented-out code, debug statements, or temporary files.
- MUST write meaningful commit messages that explain the intent, not the mechanics.

### WRONG

```text
feat: add user profiles and refactor database and fix login bug and update deps
fix: stuff
chore: cleanup
```

### CORRECT

```text
feat(profiles): add user profile page
refactor(db): extract connection logic into database module
fix(auth): resolve session expiration edge case
chore(deps): upgrade framework to v3.2
```

---

## Research Before Implementing

MUST search for existing solutions before writing new code:

1. Search the codebase for existing utilities, services, or patterns that solve the problem.
2. Search for well-maintained libraries that address the need.
3. Check internal documentation for established patterns.
4. If no existing solution exists, document the research in the PR description.

### WRONG

```text
Problem: Need to format dates
Action: Write custom date formatter from scratch
Result: Duplicate logic, inconsistent formatting across the project
```

### CORRECT

```text
Problem: Need to format dates
Action: Search codebase → found formatDate utility in src/utils/date.js
Result: Reuse existing function, consistent behavior
```

---

## Development Workflow

MUST follow this sequence for all feature and bug-fix work:

```
Research & Reuse → Plan → TDD → Implement → Review → Commit
```

### 1. Research & Reuse

- Search the codebase for existing solutions.
- Check dependencies for applicable libraries.
- Review existing patterns and conventions.

### 2. Plan

- Outline the approach before writing code.
- Identify affected modules and potential side effects.
- Consider edge cases and error scenarios.

### 3. TDD (Red → Green → Refactor)

- Write a failing test that defines the desired behavior.
- Write the minimum code to make it pass.
- Refactor while keeping tests green.

### 4. Implement

- Follow coding style rules.
- Keep commits atomic and focused.
- Run tests frequently.

### 5. Review

- Self-review the diff before requesting peer review.
- Verify all pre-commit checks pass.
- Address all review feedback.

### 6. Commit

- Use conventional commit format.
- Ensure CI is green.
- Squash-merge into main.

---

## Pre-Commit Checks

MUST run the following checks before every commit. If any check fails, the commit MUST NOT proceed:

- [ ] **Lint** — No linting errors or warnings
- [ ] **Type check** — No type errors (for typed languages)
- [ ] **Unit tests** — All unit tests pass
- [ ] **No hardcoded secrets** — No API keys, passwords, or tokens in diff
- [ ] **No debug code** — No `console.log`, `print`, `debugger`, or TODO markers
- [ ] **Formatting** — Code is formatted per project configuration

### WRONG

```text
Write code → git add . → git commit -m "fix" → push
CI fails → push fix commit → CI fails again → push another fix commit
```

### CORRECT

```text
Write code → run lint → run typecheck → run tests → all pass
→ git add (specific files) → git commit -m "fix(auth): resolve timeout on refresh"
→ push → CI green
```
