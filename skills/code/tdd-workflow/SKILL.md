---
name: tdd-workflow
description: Test-Driven Development workflow enforcing the red-green-refactor cycle to produce clean, well-tested code with minimal wasted effort.
domain: code
subdomain: testing
origin: agentix
tags: [tdd, red-green-refactor, test-first, unit-testing, specification-by-example]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# Test-Driven Development Workflow

## When to Activate

Activate this skill when the task involves writing new functionality, fixing a bug, or modifying existing behavior and the agent or user indicates a test-first approach. Also activate when the user explicitly requests TDD, red-green-refactor discipline, or asks "how should I write tests for this?"

Do NOT activate for exploratory prototyping, one-off scripts, or configuration changes with no testable logic.

## Workflow

### Phase 1: Red

1. **Identify the smallest behavioral requirement** from the specification or user request.
2. **Write a single failing test** that describes the desired behavior.
   - The test must compile (or parse) but fail at runtime.
   - Name the test to describe the behavior, not the implementation (e.g., `returns_empty_list_when_no_items_match` not `test_filter_1`).
3. **Run the test** and confirm it fails for the right reason — not a compilation error, but an assertion failure.
4. If the test passes immediately, the requirement is already satisfied; either strengthen the assertion or move to the next requirement.

### Phase 2: Green

1. **Write the minimal amount of production code** to make the failing test pass.
   - Do not add functionality beyond what the test requires.
   - Hardcoded values are acceptable at this stage if they satisfy the test.
2. **Run all tests** and confirm the new test passes and no existing tests break.
3. If multiple tests fail, address only the one you just wrote; revert and simplify if needed.

### Phase 3: Refactor

1. **Identify duplication, poor names, or structural problems** in both test and production code.
2. **Refactor incrementally** — one transformation at a time.
3. **Run all tests after each transformation** to confirm behavior is preserved.
4. Remove hardcoded values introduced in Green by generalizing the implementation.
5. Improve test clarity: extract helpers, use table-driven tests, remove redundant assertions.

### Cycle Repetition

Repeat Red → Green → Refactor for each new behavioral requirement. Each cycle should take seconds to minutes, never hours.

## Decision Matrix

| Situation | Approach | Rationale |
|---|---|---|
| New feature with clear spec | Full TDD (Red-Green-Refactor) | Spec provides behavioral anchors for test-first |
| Bug fix | Write a reproducing test first, then fix | The reproducing test prevents regression |
| Exploratory / spike | Write tests after | Rapid feedback matters more than discipline; retroactively add tests |
| Refactoring existing untested code | Characterization tests first, then refactor | Characterization tests capture current behavior before changes |
| Performance optimization | Benchmark test first, then optimize | Baseline measurement prevents subjective claims |
| UI layout changes | Visual/interaction test first | Snapshot or screenshot test anchors expected appearance |
| Data migration script | Smoke test after | Migration scripts are often one-shot; lightweight validation suffices |
| Legacy code with no tests | Strangleler pattern — add tests around boundaries before changing | Safety net before modification |

### When TDD is NOT the right choice

- One-time throwaway scripts.
- Configuration or declarative files (YAML, JSON schemas) with no logic.
- Rapid prototyping where the design is unknown and will be discarded.
- Hotfix in production where speed trumps process (add regression test after).

## Examples

### Example 1: Adding a filter function

**Red:**
```python
def test_filter_returns_only_matching_items():
    items = [1, 2, 3, 4, 5]
    result = filter_items(items, lambda x: x > 3)
    assert result == [4, 5]
```

**Green:**
```python
def filter_items(items, predicate):
    return [4, 5]  # Hardcoded — passes the test
```

**Refactor:**
```python
def filter_items(items, predicate):
    return [item for item in items if predicate(item)]
```

### Example 2: Bug fix — off-by-one in pagination

**Red (reproducer):**
```python
def test_last_page_returns_remaining_items_not_full_page():
    result = paginate(items=range(10), page=2, per_page=4)
    assert len(result) == 2  # Bug causes this to return 4 or crash
```

**Green (fix):** Correct the boundary calculation in `paginate`.

**Refactor:** Extract boundary logic into a named helper with its own tests.

### Example 3: Table-driven test for multiple cases

```python
@pytest.mark.parametrize("input,expected", [
    ([], []),
    ([1], [1]),
    ([1, 2, 3], [3]),
    ([-1, -2, 3], [3]),
])
def test_positive_filter(input, expected):
    assert filter_positives(input) == expected
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Writing all tests at once before any implementation | Long feedback loop; tests may be wrong; hard to locate failures | One test at a time, Red-Green-Refactor cycle per test |
| Skipping the Refactor phase | Duplication accumulates; code rots; design degrades | Always ask "what can I improve?" after Green |
| Testing implementation details | Tests break on harmless refactors; couple tests to code structure | Test observable behavior and public contracts |
| Hardcoding values in Green and never generalizing | Production code contains magic values | Refactor phase must generalize hardcoded returns |
| Writing trivially passing tests | False confidence; no real coverage | Every test must fail for the right reason before passing |
| Testing multiple behaviors in one test | Pinpointing failures is difficult; test becomes unmaintainable | One assertion per behavioral aspect; use focused test names |
| TDD for code that has no testable behavior | Wasted effort; tests that verify language features | Test domain logic, not framework plumbing |
| Not running tests between refactor steps | Refactor introduces undetected regressions | Run full suite after every transformation |
