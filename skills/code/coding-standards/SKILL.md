---
name: coding-standards
description: Coding standards enforcement covering naming conventions, file organization, import ordering, type safety, and documentation requirements for consistent, maintainable codebases.
domain: code
subdomain: standards
origin: agentix
tags: [coding-standards, style-guide, linting, naming-conventions, type-safety, best-practices]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# Coding Standards Enforcement

## When to Activate

Activate this skill when the task involves establishing or enforcing coding conventions, configuring linters, normalizing code style, or the user mentions coding standards, style guides, conventions, best practices, or lint rules. Also activate when the agent encounters inconsistent naming, organization, or style in a codebase and needs to apply consistent patterns.

Do NOT activate for feature development, bug fixes, or refactoring where style is not the primary concern.

## Workflow

### Step 1: Detect Existing Standards

1. Search for existing configuration: `.editorconfig`, `.eslintrc`, `pyproject.toml`, `.prettierrc`, `checkstyle.xml`, `.rubocop.yml`, `golangci.yml`.
2. Search for `CONTRIBUTING.md`, `STYLE_GUIDE.md`, or similar documentation.
3. If standards exist, enforce them — do not introduce competing conventions.
4. If no standards exist, propose defaults based on language ecosystem norms.

### Step 2: Audit Current State

1. Scan the codebase for inconsistencies in naming, organization, imports, and types.
2. Categorize violations by category (naming, file structure, imports, types, docs).
3. Prioritize by visibility and impact — public API surfaces first, internal code second.

### Step 3: Apply Standards

1. Make changes incrementally — one category at a time.
2. Automate what can be automated (linters, formatters) before manual fixes.
3. Preserve behavioral equivalence — standardization must not change logic.
4. Run tests after each batch of changes.

### Step 4: Lock In with Tooling

1. Configure linters and formatters to enforce the standards.
2. Add pre-commit hooks or CI checks to prevent regressions.
3. Document the standards in a `STYLE_GUIDE.md` or `CONTRIBUTING.md`.

## Standards

### Naming Conventions

| Entity | Convention | Example | Rationale |
|---|---|---|---|
| Classes / Types | PascalCase | `OrderProcessor`, `UserAccount` | Distinguish types from values |
| Functions / Methods | snake_case (Python), camelCase (JS/TS/Java) | `calculate_total`, `calculateTotal` | Follow language ecosystem norms |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT`, `DEFAULT_TIMEOUT` | Visually distinguish immutable values |
| Variables | snake_case (Python), camelCase (JS/TS/Java) | `order_count`, `orderCount` | Follow language ecosystem norms |
| Private members | Leading underscore (Python), `#` (JS) | `_internal_state`, `#privateField` | Signal internal implementation detail |
| Boolean variables/functions | `is_`, `has_`, `should_`, `can_` prefix | `is_valid`, `has_permission` | Make boolean intent explicit |
| Event handlers | `on_` or `handle_` prefix | `on_click`, `handle_error` | Distinguish event handlers from other functions |
| Test files | `test_<module>` or `<module>_test` | `test_order_processor.py` | Consistent discoverability |
| Test functions | `test_<behavior>` | `test_returns_zero_for_empty_cart` | Describe expected behavior |
| Type parameters | Single uppercase letter or descriptive PascalCase | `T`, `TKey`, `TValue` | Distinguish type parameters from value parameters |

**Rules:**
- Names must reveal intent — avoid `data`, `info`, `result`, `temp`, `x`.
- Avoid abbreviations unless universally understood (`id`, `url`, `http`).
- Use domain terminology consistently — do not mix synonyms (`customer` vs `client` vs `user` for the same concept).
- Names should describe what, not how — `filter_active` not `loop_and_check_flag`.

### File Organization

```
project/
├── src/
│   ├── module_name/              # One directory per domain module
│   │   ├── __init__.py           # Public API exports
│   │   ├── models.py             # Data models / entities
│   │   ├── services.py           # Business logic / services
│   │   ├── repositories.py       # Data access layer
│   │   ├── handlers.py           # Request/event handlers
│   │   └── utils.py              # Module-specific utilities
│   ├── shared/                   # Cross-cutting concerns
│   │   ├── errors.py             # Shared error types
│   │   ├── types.py              # Shared type definitions
│   │   └── config.py             # Configuration
│   └── main.py                   # Application entry point
├── tests/
│   ├── unit/
│   │   └── module_name/
│   ├── integration/
│   └── conftest.py
├── docs/
├── pyproject.toml
└── README.md
```

**Rules:**
- One module per directory; one primary concern per file.
- File names match the primary export or concern.
- Public API is re-exported through `__init__.py` (Python) or `index.ts` (TypeScript).
- Test directory structure mirrors source directory structure.
- Do not create deeply nested directory hierarchies — maximum 3 levels of nesting.

### Import Ordering

**Standard order (top to bottom, separated by blank lines):**

1. **Standard library** imports
2. **Third-party** imports
3. **Local/application** imports

```python
# Standard library
import os
import sys
from datetime import datetime

# Third-party
import requests
from fastapi import APIRouter

# Local/application
from app.models import User
from app.services import UserService
```

**Rules:**
- Alphabetize imports within each group.
- Use absolute imports over relative imports unless in the same package.
- No wildcard imports (`from module import *`).
- Remove unused imports — use automated tools.
- Each import on its own line — no `import os, sys`.

### Type Safety

| Rule | Enforced By | Example |
|---|---|---|
| All function signatures have type annotations | Linter + review | `def process(data: list[str]) -> dict[str, int]:` |
| No `Any` without explicit justification | Linter rule | `# noqa: type - third-party lib lacks stubs` |
| Return types are explicit | Linter + review | Never rely on type inference for public APIs |
| Null/None is explicit | Linter | Use `Optional[T]` / `T \| None`; never assume non-null |
| Generic collections are typed | Linter | `list[str]` not `list`; `dict[str, int]` not `dict` |
| Input validation at boundaries | Review | Validate and type-narrow at API entry points |

**Rules:**
- Enable strict mode in type checkers where feasible (`mypy --strict`, `tsconfig strict`).
- Type narrowing is preferred over type assertions (`isinstance` checks over `cast`).
- Use `Protocol` / `interface` for behavioral contracts, not structural subclassing.
- Prefer immutable types for data models: `dataclass(frozen=True)`, `readonly` properties.

### Documentation Requirements

| Element | Required | Format |
|---|---|---|
| Module (file-level) | Yes for public modules | Docstring describing purpose, key exports |
| Public classes | Yes | Docstring with purpose, attributes, usage example |
| Public methods/functions | Yes | Docstring with purpose, parameters, return value, exceptions raised |
| Parameters | Yes for public APIs | Name, type, and meaning — not just type repetition |
| Return values | Yes for public APIs | Type and meaning |
| Exceptions raised | Yes if non-obvious | Exception type and condition |
| Private methods | No (code should be self-documenting) | Optional if logic is complex |
| Inline comments | Only for "why" | Explain non-obvious decisions, not what the code does |

**Docstring template (Python):**
```python
def calculate_discount(order: Order, loyalty_tier: str) -> Decimal:
    """Calculate the discount amount for an order based on loyalty tier.

    Args:
        order: The order to calculate discount for.
        loyalty_tier: One of 'bronze', 'silver', 'gold'.

    Returns:
        The discount amount as a Decimal, never negative.

    Raises:
        ValueError: If loyalty_tier is not a recognized tier.
    """
```

**Rules:**
- Docstrings describe "what" and "why", never restate the code.
- Examples in docstrings are executable — use doctest or similar.
- Keep docs close to the code — avoid separate documentation files for API details.
- Update docs when changing behavior; stale docs are worse than no docs.

## Examples

### Example 1: Normalizing naming across a module

```python
# Before — inconsistent naming
def calcTotal(o):
    d = 0.1
    if o.VIP:
        d = 0.2
    return o.total * d

# After — consistent, descriptive naming
def calculate_discount(order: Order) -> Decimal:
    discount_rate = GOLD_DISCOUNT_RATE if order.is_vip else STANDARD_DISCOUNT_RATE
    return (order.total * discount_rate).quantize(Decimal("0.01"))
```

### Example 2: Organizing imports

```python
# Before — unorganized
from app.services import UserService
import os
import requests
from datetime import datetime
from app.models import User

# After — ordered and grouped
import os
from datetime import datetime

import requests

from app.models import User
from app.services import UserService
```

### Example 3: Adding type annotations to a public API

```python
# Before — no types
def find_users(filters, limit=None):
    ...

# After — fully typed
def find_users(
    filters: UserFilters,
    limit: int | None = None,
) -> list[User]:
    ...
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Inconsistent naming across modules | Readers must mentally translate between conventions; increases cognitive load | Apply one naming convention across the entire codebase |
| Mixing paradigms without reason | OOP and functional styles intermixed randomly confuses readers | Choose one dominant paradigm per module; mix only with clear justification |
| Over-abbreviated names | `u`, `fn`, `ctx` save keystrokes but cost readability | Use full descriptive names; abbreviate only universally understood terms |
| Organizing by technical layer only | All controllers in one dir, all models in another — business concepts are fragmented | Organize by domain module first, technical layer second |
| No linting or formatting tooling | Standards exist on paper but are not enforced | Automate with linters, formatters, and CI checks |
| Adding types everywhere including private internals | Excessive typing slows development without proportional safety benefit | Type public APIs strictly; private internals can be less strict |
| Documentation that restates the code | `# Increment i by 1` above `i += 1` adds noise, not value | Document "why", not "what"; let code speak for itself |
| Different standards per developer | Inconsistency undermines the purpose of standards | One standard for the team; configure shared tooling |
