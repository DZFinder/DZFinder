---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

Extends: common/coding-style.md

# TypeScript/JavaScript Coding Standards

## Interfaces vs Types

SHALL use `interface` for object shapes. SHALL use `type` for unions, intersections, and mapped types.

```typescript
// WRONG
type User = {
  name: string;
  email: string;
};

interface Status = 'active' | 'inactive';
```

```typescript
// CORRECT
interface User {
  name: string;
  email: string;
}

type Status = 'active' | 'inactive';
```

## No `any`

MUST NOT use `any`. SHALL use `unknown` and narrow with type guards.

```typescript
// WRONG
function parse(value: any) {
  return value.name;
}
```

```typescript
// CORRECT
function parse(value: unknown) {
  if (typeof value === 'object' && value !== null && 'name' in value) {
    return (value as { name: string }).name;
  }
  throw new Error('Invalid value');
}
```

## Type-Only Imports

SHALL use `import type` for type-only imports.

```typescript
// WRONG
import { User, createUser } from './users';
```

```typescript
// CORRECT
import type { User } from './users';
import { createUser } from './users';
```

## Readonly for Immutability

MUST use `readonly` for arrays and object properties that do not change after construction.

```typescript
// WRONG
interface Config {
  endpoints: string[];
  options: { debug: boolean };
}
```

```typescript
// CORRECT
interface Config {
  readonly endpoints: readonly string[];
  readonly options: { readonly debug: boolean };
}
```

## Discriminated Unions for State

SHALL use discriminated unions to model state with a literal `type` or `status` tag.

```typescript
// WRONG
interface AsyncData<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
}
```

```typescript
// CORRECT
type AsyncData<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error };
```

## Early Returns

SHALL prefer early returns over deep nesting.

```typescript
// WRONG
function process(user: User | null) {
  if (user) {
    if (user.isActive) {
      return user.name;
    } else {
      return 'inactive';
    }
  } else {
    return 'no user';
  }
}
```

```typescript
// CORRECT
function process(user: User | null) {
  if (!user) return 'no user';
  if (!user.isActive) return 'inactive';
  return user.name;
}
```

## Const Assertions

SHALL use `as const` for literal types and tuple types.

```typescript
// WRONG
const ROLES = { admin: 'admin', user: 'user' };
type Role = typeof ROLES[keyof typeof ROLES];
```

```typescript
// CORRECT
const ROLES = { admin: 'admin', user: 'user' } as const;
type Role = typeof ROLES[keyof typeof ROLES];
```

## Handle Promise Rejections

MUST NOT leave floating promises. SHALL always handle rejections with `.catch()` or `try/catch` with `await`.

```typescript
// WRONG
function save(data: Data) {
  api.post('/data', data);
}
```

```typescript
// CORRECT
async function save(data: Data): Promise<void> {
  try {
    await api.post('/data', data);
  } catch (error) {
    logger.error('Failed to save data', { error });
    throw error;
  }
}
```

## Runtime Validation at API Boundaries

MUST validate data at API boundaries using Zod schemas. SHALL NOT trust external input.

```typescript
// WRONG
function handleRequest(body: unknown) {
  const user = body as User;
  saveUser(user);
}
```

```typescript
// CORRECT
import { z } from 'zod';

const UserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
});

function handleRequest(body: unknown) {
  const user = UserSchema.parse(body);
  saveUser(user);
}
```

## No console.log in Production

MUST NOT use `console.log` in production code. SHALL use structured logging.

```typescript
// WRONG
console.log('User logged in', userId);
console.error('Database connection failed', err);
```

```typescript
// CORRECT
logger.info('User logged in', { userId });
logger.error('Database connection failed', { error: err });
```
