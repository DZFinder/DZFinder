# Universal Testing Rules

## Coverage Target

- MUST maintain a minimum of **80% code coverage** across the project.
- All new code MUST have accompanying tests before merge.
- Critical paths (authentication, payment, data integrity) MUST have integration tests regardless of unit test coverage.
- Coverage numbers MUST NOT be gamed — avoid writing trivial tests solely to increase percentages.

---

## TDD Workflow

MUST follow the Red-Green-Refactor cycle for all feature work:

1. **RED** — Write a failing test that describes the desired behavior.
2. **GREEN** — Write the minimum code required to make the test pass.
3. **REFACTOR** — Clean up the implementation while keeping all tests green.

NEVER write production code without a failing test first (except for trivial getters/setters or structural boilerplate).

### WRONG

```text
1. Implement feature
2. Write tests to cover it
3. Discover edge cases weren't handled
4. Patch edge cases
5. Tests are coupled to implementation details
```

### CORRECT

```text
1. Write test: "should reject order with negative quantity"
2. Run test → RED (feature doesn't exist)
3. Implement validation logic
4. Run test → GREEN
5. Refactor: extract validator into shared module
6. Run all tests → GREEN
```

---

## AAA Test Structure

Every test MUST follow the Arrange-Act-Assert pattern.

- **Arrange** — Set up test data, mocks, and preconditions.
- **Act** — Execute the function or system under test.
- **Assert** — Verify the outcome matches expectations.

### WRONG

```js
test('calculateTotal', () => {
  expect(calculateTotal([{ price: 10, qty: 2 }])).toBe(20);
  expect(calculateTotal([{ price: 5, qty: 3 }])).toBe(15);
  expect(calculateTotal([])).toBe(0);
  // Multiple assertions, no structure, mixed concerns
});
```

### CORRECT

```js
test('calculateTotal returns sum of price * quantity for all items', () => {
  // Arrange
  const items = [{ price: 10, qty: 2 }, { price: 5, qty: 3 }];

  // Act
  const result = calculateTotal(items);

  // Assert
  expect(result).toBe(35);
});

test('calculateTotal returns 0 for empty item list', () => {
  // Arrange
  const items = [];

  // Act
  const result = calculateTotal(items);

  // Assert
  expect(result).toBe(0);
});
```

---

## Test Naming Conventions

MUST name tests to clearly describe **what is being tested** and the **expected outcome**.

Pattern: `should [expected behavior] when [condition/precondition]`

- NEVER use vague names like `test1`, `works`, or `handles it`.
- MUST make the test purpose clear from the name alone, without reading the body.

### WRONG

```js
test('discount', () => { /* ... */ });
test('test2', () => { /* ... */ });
test('works fine', () => { /* ... */ });
```

### CORRECT

```js
test('should apply 20% discount when user is a member for over 5 years', () => { /* ... */ });
test('should throw ValidationError when order has no items', () => { /* ... */ });
test('should return 0 discount when user is not a member', () => { /* ... */ });
```

---

## Test Isolation

- MUST NOT share mutable state between tests.
- MUST NOT depend on test execution order.
- MUST reset or recreate all state between tests.
- MUST use fresh instances of the system under test for each test.

### WRONG

```js
let user;

test('creates user', () => {
  user = createUser('Alice');
  expect(user.name).toBe('Alice');
});

test('updates user', () => {
  // Depends on previous test having run
  updateUser(user, { name: 'Bob' });
  expect(user.name).toBe('Bob');
});
```

### CORRECT

```js
test('creates user with given name', () => {
  const user = createUser('Alice');
  expect(user.name).toBe('Alice');
});

test('updates user name', () => {
  const user = createUser('Alice');
  const updated = updateUser(user, { name: 'Bob' });
  expect(updated.name).toBe('Bob');
});
```

---

## Test Categories

| Category | Scope | Speed | When to Use |
|---|---|---|---|
| **Unit** | Single function, class, or module | Fast (<10ms) | Business logic, validation, transformations |
| **Integration** | Multiple modules or external services | Medium (100ms–5s) | Database queries, API endpoints, message queues |
| **E2E** | Full user flow through the system | Slow (>5s) | Critical user journeys, login/checkout/onboarding |

- MUST write unit tests for all business logic.
- MUST write integration tests for all data access and external service interactions.
- MUST write E2E tests for at minimum the top 3 critical user flows.
- MUST NOT use E2E tests for logic that can be verified with unit tests.

---

## Mocking Rules

- MUST mock external dependencies (databases, HTTP APIs, file systems, time).
- MUST NOT mock the system under test or its internal logic.
- MUST NOT mock to make tests pass — if a test requires extensive mocking, the design may need improvement.
- MUST reset all mocks between tests.

### WRONG

```js
test('processOrder calculates total', () => {
  const order = { items: [{ price: 10, qty: 2 }] };
  const calculator = {
    calculate: jest.fn().mockReturnValue(20), // mocking internal logic
  };
  expect(calculator.calculate(order)).toBe(20);
  // This tests the mock, not the actual logic
});
```

### CORRECT

```js
test('processOrder calculates total from items', () => {
  // Arrange
  const order = { items: [{ price: 10, qty: 2 }] };
  const paymentGateway = { charge: jest.fn().mockResolvedValue({ success: true }) };

  // Act
  const result = processOrder(order, paymentGateway);

  // Assert
  expect(result.total).toBe(20);
  expect(paymentGateway.charge).toHaveBeenCalledWith(20);
});
```

---

## Coverage Requirements

- All **new code** MUST have tests before merge. No exceptions.
- All **bug fixes** MUST include a regression test that reproduces the original bug.
- **Critical paths** (auth, payment, data mutation) MUST have integration tests.
- **Public APIs** MUST have contract tests verifying input/output behavior.
- MUST track coverage in CI. Coverage MUST NOT drop below the 80% threshold.

### WRONG

```text
Bug: discount applied twice for premium users
Fix: added condition to prevent double application
No test added → same bug could recur
```

### CORRECT

```text
Bug: discount applied twice for premium users
Test: should apply discount only once for premium users → RED
Fix: added condition to prevent double application
Test: → GREEN
CI: coverage remains at 82%
```
