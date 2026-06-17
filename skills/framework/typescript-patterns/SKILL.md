---
name: typescript-patterns
description: TypeScript type-safe patterns covering discriminated unions, builder pattern, brand types, template literal types, and type guards.
domain: framework
subdomain: typescript
origin: agentix
tags: [typescript, type-safety, generics, discriminated-unions, type-guards, brand-types]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# TypeScript Type-Safe Patterns

## When to Activate

Activate this skill when writing TypeScript that demands compile-time safety. Specifically when:

- Modeling domain states that are mutually exclusive
- Building fluent APIs or configuration objects
- Preventing invalid values at the type level
- Creating narrow string/number types from patterns
- Narrowing types safely without assertions
- Eliminating `any` from a codebase

## Workflow

1. **Model the domain** — Identify states, transitions, and invariants that should be enforced at compile time.
2. **Choose the pattern** — Use the decision matrix to select the type-level pattern.
3. **Implement incrementally** — Add types bottom-up; ensure each layer compiles before adding complexity.
4. **Verify** — Confirm that invalid states are unrepresentable and that the compiler catches them.

## Decision Matrix

### Type Problem → Pattern

| Type Problem                               | Pattern                     | Example Use Case                              |
|------------------------------------------|-----------------------------|-----------------------------------------------|
| Mutually exclusive object shapes          | Discriminated union         | API responses, state machines, events         |
| Fluent / step-by-step object construction | Builder pattern             | Query builders, config objects, HTTP clients  |
| Preventing value mixing at compile time   | Brand types (opaque types)  | UserId vs OrderId, Celsius vs Fahrenheit      |
| String patterns / constrained formats     | Template literal types      | CSS units, event names, route paths           |
| Narrowing from a broader type             | Type guards / predicates    | Filtering mixed arrays, validating input      |
| Shared shape with type variation           | Generic constraints         | Repositories, mappers, API clients            |
| Exhaustive matching on variants           | Switch + never check        | Reducers, event handlers, match functions     |

## Examples

### Discriminated Unions

```ts
type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

function divide(a: number, b: number): Result<number, string> {
  if (b === 0) return err('Division by zero');
  return ok(a / b);
}

const result = divide(10, 2);
if (result.ok) {
  console.log(result.value);
} else {
  console.error(result.error);
}
```

```ts
type NetworkState =
  | { status: 'idle' }
  | { status: 'loading'; startedAt: number }
  | { status: 'success'; data: unknown }
  | { status: 'error'; error: Error; retryCount: number };

function handleState(state: NetworkState): string {
  switch (state.status) {
    case 'idle': return 'Ready';
    case 'loading': return `Loading since ${state.startedAt}`;
    case 'success': return `Got: ${JSON.stringify(state.data)}`;
    case 'error': return `Failed: ${state.error.message} (retries: ${state.retryCount})`;
  }
}
```

### Builder Pattern

```ts
class QueryBuilder<T> {
  private filters: string[] = [];
  private orderField?: string;
  private limitValue?: number;

  where(condition: string): this {
    this.filters.push(condition);
    return this;
  }

  orderBy(field: string): this {
    this.orderField = field;
    return this;
  }

  limit(count: number): this {
    this.limitValue = count;
    return this;
  }

  build(): string {
    let query = 'SELECT * FROM table';
    if (this.filters.length) query += ` WHERE ${this.filters.join(' AND ')}`;
    if (this.orderField) query += ` ORDER BY ${this.orderField}`;
    if (this.limitValue) query += ` LIMIT ${this.limitValue}`;
    return query;
  }
}

const sql = new QueryBuilder()
  .where('active = true')
  .where('age > 18')
  .orderBy('name')
  .limit(10)
  .build();
```

### Brand Types

```ts
type Brand<T, B extends string> = T & { readonly __brand: B };

type UserId = Brand<string, 'UserId'>;
type OrderId = Brand<string, 'OrderId'>;

function createUserId(id: string): UserId {
  return id as UserId;
}

function createOrderId(id: string): OrderId {
  return id as OrderId;
}

function getUser(id: UserId): void { /* ... */ }
function getOrder(id: OrderId): void { /* ... */ }

const uid = createUserId('abc');
const oid = createOrderId('xyz');

getUser(uid);
// getUser(oid); // Compile error: OrderId is not assignable to UserId
```

### Template Literal Types

```ts
type EventName = 'click' | 'hover' | 'focus';
type EventHandler = `on${Capitalize<EventName>}`;
// "onClick" | "onHover" | "onFocus"

type CSSUnit = `${number}${'px' | 'rem' | 'em' | '%' | 'vh' | 'vw'}`;
const width: CSSUnit = '100px';
// const bad: CSSUnit = 'abc'; // Error

type HTTPMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';
type APIRoute = `/api/${string}`;
type EndpointKey = `${HTTPMethod} ${APIRoute}`;
// "GET /api/..." | "POST /api/..." | ...
```

### Type Guards

```ts
interface Dog {
  kind: 'dog';
  bark(): void;
}

interface Cat {
  kind: 'cat';
  meow(): void;
}

type Pet = Dog | Cat;

function isDog(pet: Pet): pet is Dog {
  return pet.kind === 'dog';
}

function isCat(pet: Pet): pet is Cat {
  return pet.kind === 'cat';
}

function interact(pet: Pet) {
  if (isDog(pet)) {
    pet.bark();
  } else {
    pet.meow();
  }
}
```

```ts
function isNonNull<T>(value: T): value is NonNullable<T> {
  return value !== null && value !== undefined;
}

const items: (string | null)[] = ['a', null, 'b', undefined];
const filtered: string[] = items.filter(isNonNull);
```

### Exhaustive Check

```ts
type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rectangle'; width: number; height: number }
  | { kind: 'triangle'; base: number; height: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case 'circle': return Math.PI * shape.radius ** 2;
    case 'rectangle': return shape.width * shape.height;
    case 'triangle': return 0.5 * shape.base * shape.height;
    default: {
      const _exhaustive: never = shape;
      throw new Error(`Unhandled shape: ${_exhaustive}`);
    }
  }
}
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                        | Correct Approach                                         |
|--------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| Using `any` type                           | Opts out of type checking entirely; hides bugs          | Use `unknown` and narrow, or define a proper type        |
| Type assertions (`as X`)                   | Overrides the compiler; no runtime check; can fail      | Use type guards or discriminated unions to narrow        |
| Ignoring strict mode                       | Allows implicit any, null leaks, and missing checks     | Enable `strict: true` in tsconfig                        |
| Non-discriminated unions                   | Cannot narrow; requires manual property checking        | Add a discriminant field (e.g., `type`, `kind`, `status`)|
| Overlapping type assertions in a chain     | `as unknown as X` is a code smell; breaks safety       | Redesign types; use generics or branded types            |
| Using `// @ts-ignore` or `// @ts-expect-error` | Suppresses real errors; masks bugs                  | Fix the type error; if unavoidable, document why         |
| Union of all possible fields (not discriminated) | Invalid combinations representable; no narrowing  | Discriminated union with shared field                    |
