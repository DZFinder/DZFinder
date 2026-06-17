---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/*.spec.tsx"
---

Extends: common/testing.md

# TypeScript/JavaScript Testing Rules

## Test Frameworks

SHALL use Vitest for unit tests. SHALL use Playwright for end-to-end tests.

```typescript
// WRONG
import { test } from 'jest';
```

```typescript
// CORRECT
import { describe, it, expect } from 'vitest';
```

## AAA Structure with Descriptive Names

MUST structure tests with Arrange-Act-Assert phases. SHALL use descriptive test names that state the expected behavior.

```typescript
// WRONG
it('works', () => {
  const result = add(1, 2);
  expect(result).toBe(3);
});
```

```typescript
// CORRECT
it('should return the sum of two positive numbers', () => {
  // Arrange
  const a = 1;
  const b = 2;

  // Act
  const result = add(a, b);

  // Assert
  expect(result).toBe(3);
});
```

## Describe/It Organization

SHALL organize tests with `describe`/`it` blocks grouped by feature or module.

```typescript
// WRONG
it('creates a user', () => { /* ... */ });
it('updates a user', () => { /* ... */ });
it('deletes a user', () => { /* ... */ });
it('creates an order', () => { /* ... */ });
it('cancels an order', () => { /* ... */ });
```

```typescript
// CORRECT
describe('UserService', () => {
  describe('create', () => {
    it('should persist a valid user', () => { /* ... */ });
  });

  describe('update', () => {
    it('should apply partial updates', () => { /* ... */ });
  });

  describe('delete', () => {
    it('should remove the user record', () => { /* ... */ });
  });
});

describe('OrderService', () => {
  describe('create', () => {
    it('should create an order for an existing user', () => { /* ... */ });
  });

  describe('cancel', () => {
    it('should mark the order as cancelled', () => { /* ... */ });
  });
});
```

## Mock External Dependencies Only

MUST mock external dependencies (network calls, databases, file system). SHALL NOT mock internal logic or modules under test.

```typescript
// WRONG
vi.mock('./validators');
it('should validate input', () => {
  const validate = vi.fn().mockReturnValue(true);
  expect(processData({ name: 'test' }, validate)).toBeDefined();
});
```

```typescript
// CORRECT
vi.mock('./api-client');
it('should submit valid form data', async () => {
  const submit = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });
  await submitForm({ name: 'test' });
  expect(submit).toHaveBeenCalledWith('/forms', { name: 'test' });
});
```

## No `test.only` in Committed Code

SHALL use `test.skip` for temporarily disabled tests. MUST NOT commit `test.only` or `describe.only`.

```typescript
// WRONG
it.only('should work on my machine', () => { /* ... */ });
describe.only('UserService', () => { /* ... */ });
```

```typescript
// CORRECT
it.skip('should handle concurrent updates', () => { /* ... */ });
```

## Snapshot Testing Restrictions

SHALL use snapshot testing only for serializable, stable outputs. MUST NOT snapshot large or frequently changing data.

```typescript
// WRONG
expect(fullApiResponse).toMatchSnapshot();
expect(largeHtmlString).toMatchSnapshot();
```

```typescript
// CORRECT
expect(parseConfig('debug=true')).toMatchInlineSnapshot(`
  {
    "debug": true,
  }
`);
```

## Test Error Paths and Edge Cases

MUST test error paths and edge cases, not only happy paths. SHALL verify thrown errors and error returns.

```typescript
// WRONG
it('should parse valid JSON', () => {
  expect(parse('{"a":1}')).toEqual({ a: 1 });
});
```

```typescript
// CORRECT
describe('parse', () => {
  it('should parse valid JSON', () => {
    expect(parse('{"a":1}')).toEqual({ a: 1 });
  });

  it('should throw on invalid JSON', () => {
    expect(() => parse('{invalid}')).toThrow(SyntaxError);
  });

  it('should throw on non-string input', () => {
    expect(() => parse(null as unknown as string)).toThrow(TypeError);
  });

  it('should handle deeply nested input', () => {
    const deep = { a: { b: { c: { d: 'value' } } } };
    expect(parse(JSON.stringify(deep))).toEqual(deep);
  });
});
```

## Type-Safe Mocks

MUST NOT use `as any` in test files. SHALL create type-safe mocks using `vi.fn<>()` or utility types.

```typescript
// WRONG
const mockRepo = {
  find: vi.fn() as any,
  save: vi.fn() as any,
};
```

```typescript
// CORRECT
import type { UserRepository } from './user-repository';

function createMockRepo(overrides: Partial<UserRepository> = {}): UserRepository {
  return {
    find: vi.fn(),
    save: vi.fn(),
    delete: vi.fn(),
    ...overrides,
  };
}

const mockRepo = createMockRepo({
  find: vi.fn().mockResolvedValue({ id: '1', name: 'Alice' }),
});
```
