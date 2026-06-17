---
name: code-review
description: Systematic code review process covering security, performance, readability, patterns, and test coverage with severity-based prioritization.
domain: code
subdomain: review
origin: agentix
tags: [code-review, pull-request, pr-review, security-review, performance-review, quality-gate]
tools:
  - file_read
  - file_search
  - terminal
  - git
---

# Systematic Code Review

## When to Activate

Activate this skill when the task involves reviewing a pull request, evaluating a diff, auditing existing code, or the user asks for a code quality assessment. Also activate when the user says "check my code", "review this PR", or "what's wrong with this code?".

Do NOT activate for simple formatting requests or when the user is asking for a feature implementation rather than a review.

## Workflow

### Step 1: Gather Context

1. Identify the scope of changes: diff, file list, branch comparison.
2. Read the commit messages and PR description for intent.
3. Identify the affected module boundaries and dependencies.
4. Note the author and reviewers already assigned.

### Step 2: Security Scan

1. **Injection vectors**: SQL, command, template injection in user-controlled input paths.
2. **Secrets exposure**: Hardcoded API keys, tokens, passwords, private keys in source.
3. **Authentication/Authorization**: Missing auth checks, privilege escalation paths, insecure session handling.
4. **Data validation**: Missing input sanitization, trust boundaries violated.
5. **Dependency vulnerabilities**: Known CVEs in new or updated dependencies.
6. **Cryptographic misuse**: Weak algorithms, hardcoded IVs, improper key management.

### Step 3: Performance Check

1. **Algorithmic complexity**: N+1 queries, O(n²) where O(n) suffices, unnecessary loops.
2. **Resource management**: Unclosed connections, missing disposals, memory leak patterns.
3. **Caching opportunities**: Repeated expensive computations, cacheable data fetched per request.
4. **Async/blocking**: Blocking calls on hot paths, missing async where it matters.
5. **Data transfer**: Over-fetching, missing pagination, unbounded result sets.

### Step 4: Readability and Maintainability

1. **Naming**: Do names reveal intent? Are domain terms used consistently?
2. **Function size**: Do functions do one thing? Are they shorter than ~30 lines?
3. **Abstraction level**: Is each function at a single level of abstraction?
4. **Comments**: Do comments explain "why" not "what"? Are there misleading or stale comments?
5. **Dead code**: Unused imports, unreachable branches, commented-out code.

### Step 5: Pattern Compliance

1. **Consistency**: Does the change follow existing patterns in the codebase?
2. **SOLID principles**: Single responsibility violations, leaky abstractions, rigid hierarchies.
3. **Error handling**: Are errors propagated or swallowed? Is the strategy consistent?
4. **Logging**: Are log levels appropriate? Is sensitive data excluded from logs?
5. **Concurrency**: Race conditions, shared mutable state, missing synchronization.

### Step 6: Test Coverage

1. **New behavior tested**: Does every new behavioral requirement have a corresponding test?
2. **Edge cases**: Boundary values, empty inputs, error conditions covered?
3. **Test quality**: Are tests testing behavior or implementation? Are they deterministic?
4. **Regression risk**: Did the change break or remove existing tests without replacement?
5. **Integration coverage**: Do integration tests cover critical cross-module paths?

### Step 7: Produce the Review

1. **Categorize every finding** by severity (see Decision Matrix).
2. **Provide actionable suggestions** — show the fix, not just the problem.
3. **Acknowledge what's done well** to reinforce good practices.
4. **Distinguish blockers from suggestions** — only critical/high findings block merge.

## Decision Matrix

### Severity Levels

| Severity | Criteria | Action Required | Examples |
|---|---|---|---|
| **Critical** | Security vulnerability, data loss risk, production crash | Must fix before merge | SQL injection, auth bypass, unhandled null on critical path |
| **High** | Significant bug, performance regression, data corruption risk | Must fix before merge | N+1 query on list endpoint, race condition on write path, missing error handling for expected failures |
| **Medium** | Code smell, maintainability concern, missing test coverage | Should fix before merge; may merge with tracked follow-up | Function exceeds 50 lines, missing test for edge case, inconsistent error pattern |
| **Low** | Style, naming, minor refactoring opportunity | Optional; track as tech debt | Variable name could be clearer, comment could be improved, minor DRY violation |
| **Info** | Observation, question, or positive note | No action required | "This pattern is elegant", "Consider this for future work" |

### Review Focus by Change Type

| Change Type | Primary Focus Areas | Secondary Focus |
|---|---|---|
| New feature | Test coverage, API design, error handling | Performance, naming |
| Bug fix | Root cause correctness, regression test | Side effects, similar bugs elsewhere |
| Refactor | Behavioral equivalence, test stability | No new features sneaked in |
| Performance change | Benchmark evidence, no regressions | Correctness under load |
| Dependency update | Breaking changes, license compatibility | Security advisories |
| Configuration change | Security implications, blast radius | Documentation |
| Database migration | Data integrity, rollback safety | Performance impact |

## Examples

### Example 1: Critical finding

```python
# FINDING: Critical — SQL injection vulnerability
cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")

# SUGGESTED FIX:
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
```

### Example 2: High finding

```python
# FINDING: High — N+1 query in loop
for order in orders:
    user = db.get_user(order.user_id)  # One query per order

# SUGGESTED FIX:
user_ids = {order.user_id for order in orders}
users = db.get_users_by_ids(user_ids)  # Single batch query
user_map = {u.id: u for u in users}
```

### Example 3: Medium finding

```python
# FINDING: Medium — Missing test for empty input edge case
# The function `parse_config` handles empty strings by returning defaults,
# but no test verifies this behavior.

# SUGGESTED TEST:
def test_parse_config_returns_defaults_for_empty_string():
    result = parse_config("")
    assert result == DEFAULT_CONFIG
```

### Example 4: Low finding

```python
# FINDING: Low — Variable name `d` is unclear
duration = calculate_duration(start, end)  # More descriptive
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Rubber-stamping | Approving without thorough review defeats the purpose | Review every changed line; use a checklist |
| Style-only reviews | Focusing exclusively on formatting misses real issues | Automate style with linters; focus review on logic and design |
| Reviewing own code | Blind spots to one's own mistakes; no second perspective | Always require at least one independent reviewer |
| Nitpicking every minor issue | Demoralizes authors; obscures important findings | Group low-severity items; prioritize critical/high |
| Providing problems without solutions | Author must guess the fix; slows iteration | Show the suggested code change or pattern |
| Reviewing too late | Large PRs accumulate issues; feedback comes after sunk cost | Review early and often; encourage small PRs |
| Ignoring test changes | Bugs hide in test modifications as much as production code | Review tests with the same rigor as production code |
| Assuming context is obvious | Future readers lack the reviewer's mental state | Document the "why" behind findings |
