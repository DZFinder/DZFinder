# Universal Coding Style & Quality Rules

## Immutability

PREFER immutability in all code. Variables, collections, and objects that do not need to change MUST be declared as immutable.

- ALWAYS use `const` (or equivalent) for variables that are never reassigned.
- ALWAYS use `readonly` (or equivalent) for class fields that are set only at construction.
- PREFER frozen or deeply-immutable objects for shared or returned data.
- NEVER mutate function parameters.

### WRONG

```js
let taxRate = 0.08;
function applyDiscount(order, amount) {
  order.total -= amount; // mutates parameter
  return order;
}
const defaults = { timeout: 3000 };
defaults.timeout = 5000; // mutates shared object
```

### CORRECT

```js
const TAX_RATE = 0.08;
function applyDiscount(order, amount) {
  return { ...order, total: order.total - amount };
}
const DEFAULTS = Object.freeze({ timeout: 3000 });
```

---

## KISS / YAGNI

ALWAYS keep implementations as simple as possible. NEVER add abstractions, patterns, or features until they are demonstrably needed.

- AVOID speculative generalization ("we might need this later").
- AVOID creating interfaces or base classes for a single implementation.
- NEVER wrap a simple operation in a layer of indirection without clear benefit.

### WRONG

```js
class AbstractUserFactory {
  createUser(type) { /* ... */ }
}
class AdminUserFactory extends AbstractUserFactory {
  createUser() { return { role: 'admin' }; }
}
// Only one implementation ever exists
```

### CORRECT

```js
function createUser(role) {
  return { role };
}
```

---

## DRY

MUST extract shared or duplicated logic into a single, well-named function or module. NEVER copy-paste code with minor variations.

- When the same logic appears in 3 or more places, it MUST be extracted.
- Parameterize variations rather than duplicating entire blocks.
- AVOID premature extraction when logic is only coincidentally similar.

### WRONG

```js
function formatUsd(amount) {
  return `$${amount.toFixed(2)}`;
}
function formatEur(amount) {
  return `€${amount.toFixed(2)}`;
}
function formatGbp(amount) {
  return `£${amount.toFixed(2)}`;
}
```

### CORRECT

```js
function formatCurrency(amount, symbol) {
  return `${symbol}${amount.toFixed(2)}`;
}
```

---

## File Organization

- PREFER files of 200–400 lines.
- Files MUST NOT exceed 800 lines. If they do, split by responsibility.
- Each file MUST encapsulate one concept, one class, or one cohesive group of utilities.
- PREFER flat directory structures; AVOID nesting deeper than 4 levels.

### WRONG

```
src/
  utils/
    helpers/
      misc/
        index.js   ← 950 lines of unrelated functions
```

### CORRECT

```
src/
  utils/
    format-currency.js    ← 80 lines
    parse-date.js         ← 120 lines
    validate-input.js     ← 150 lines
```

---

## Error Handling

- MUST handle errors explicitly. NEVER use bare `catch` blocks.
- NEVER swallow errors silently. Every `catch` MUST either re-throw, log, or handle the error meaningfully.
- MUST use specific error types so callers can distinguish failure modes.
- AVOID using exceptions for control flow on expected conditions.

### WRONG

```js
try {
  saveUser(user);
} catch (e) {
  // swallowed
}

try {
  parseConfig(raw);
} catch (e) {
  throw e; // pointless re-wrap
}
```

### CORRECT

```js
try {
  saveUser(user);
} catch (error) {
  logger.error('Failed to save user', { userId: user.id, error });
  throw new PersistenceError('User save failed', { cause: error });
}

const config = parseConfig(raw);
if (!config) {
  throw new ConfigError('Invalid configuration');
}
```

---

## Input Validation

- MUST validate all input at system boundaries (API handlers, CLI entry points, public module APIs).
- MUST fail fast — reject invalid input immediately with a descriptive error.
- AVOID validating deep inside internal functions when the boundary already guarantees invariants.

### WRONG

```js
function processOrder(order) {
  const total = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  // No validation — order.items could be undefined
  chargeCreditCard(order.payment, total);
}
```

### CORRECT

```js
function processOrder(order) {
  if (!order || !Array.isArray(order.items) || order.items.length === 0) {
    throw new ValidationError('Order must contain at least one item');
  }
  if (!order.payment) {
    throw new ValidationError('Payment information is required');
  }
  const total = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  chargeCreditCard(order.payment, total);
}
```

---

## Naming Conventions

| Element | Convention | Example |
|---|---|---|
| Variables, functions, methods | camelCase | `userCount`, `calculateTotal` |
| Types, classes, interfaces | PascalCase | `UserAccount`, `PaymentService` |
| Constants (true constants) | UPPER_SNAKE_CASE | `MAX_RETRIES`, `DEFAULT_TIMEOUT` |
| Boolean variables/properties | is/has/should/can prefix | `isActive`, `hasPermission`, `shouldRetry` |
| Private/internal members | Prefix with `_` | `_internalState` |

- MUST be descriptive. NEVER use single-letter names except in trivial lambdas (`i`, `j` in loops).
- AVOID abbreviations that are not universally understood.
- MUST name functions after what they do, not how they do it.

### WRONG

```js
const d = new Date();
const flag = true;
function proc(o) { /* ... */ }
const MAX = 100;
```

### CORRECT

```js
const currentDate = new Date();
const isVerified = true;
function processOrder(order) { /* ... */ }
const MAX_RETRY_COUNT = 100;
```

---

## Code Smells

### Deep Nesting → Early Returns

MUST use early returns, guard clauses, or continue/break to avoid nesting deeper than 3 levels.

### WRONG

```js
function getDiscount(user) {
  if (user) {
    if (user.isMember) {
      if (user.yearsActive > 5) {
        return 0.2;
      } else {
        return 0.1;
      }
    } else {
      return 0;
    }
  } else {
    return 0;
  }
}
```

### CORRECT

```js
function getDiscount(user) {
  if (!user || !user.isMember) return 0;
  if (user.yearsActive > 5) return 0.2;
  return 0.1;
}
```

### Magic Numbers → Named Constants

MUST replace unexplained numeric or string literals with named constants.

### WRONG

```js
if (retries > 3) { /* ... */ }
setTimeout(refresh, 60000);
```

### CORRECT

```js
const MAX_RETRY_COUNT = 3;
const REFRESH_INTERVAL_MS = 60_000;

if (retries > MAX_RETRY_COUNT) { /* ... */ }
setTimeout(refresh, REFRESH_INTERVAL_MS);
```

### Long Parameter Lists → Options Objects

When a function accepts 4 or more parameters, MUST use an options object.

### WRONG

```js
function createUser(name, email, role, isActive, department, startDate) { /* ... */ }
createUser('Alice', 'alice@example.com', 'admin', true, 'Engineering', '2024-01-01');
```

### CORRECT

```js
function createUser(options) {
  const { name, email, role, isActive, department, startDate } = options;
  // ...
}
createUser({
  name: 'Alice',
  email: 'alice@example.com',
  role: 'admin',
  isActive: true,
  department: 'Engineering',
  startDate: '2024-01-01',
});
```

---

## Quality Checklist

Every code change MUST satisfy the following before being submitted for review:

- [ ] All new variables use `const` / `readonly` unless mutation is required
- [ ] No duplicated logic — shared code is extracted into a single location
- [ ] All inputs at boundaries are validated and invalid input fails fast
- [ ] No bare `catch` blocks; every error is logged, re-thrown, or handled
- [ ] No magic numbers or strings — all literals are named constants
- [ ] Nesting does not exceed 3 levels; early returns are used
- [ ] File length is within the 200–400 line target (never exceeds 800)
- [ ] Boolean variables use `is`/`has`/`should`/`can` prefixes
- [ ] Functions with 4+ parameters use an options object
- [ ] No commented-out code or dead code remains
