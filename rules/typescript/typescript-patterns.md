---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

Extends: common/patterns.md

# TypeScript/JavaScript Architectural Patterns

## Generic ApiResponse Type

SHALL use a generic `ApiResponse<T>` type for all API return values. MUST model success and error states as a discriminated union.

```typescript
// WRONG
async function fetchUser(id: string): Promise<User | null> {
  // caller cannot distinguish "not found" from "server error"
}
```

```typescript
// CORRECT
type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

async function fetchUser(id: string): Promise<ApiResponse<User>> {
  try {
    const data = await db.users.findById(id);
    if (!data) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `User ${id} not found` } };
    }
    return { ok: true, data };
  } catch (cause) {
    return { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Unexpected failure' } };
  }
}

// Usage with exhaustive narrowing
const result = await fetchUser('1');
if (result.ok) {
  console.log(result.data.name);
} else {
  console.error(result.error.code);
}
```

## Custom Hooks Pattern

SHALL extract reusable stateful logic into custom hooks. MUST prefix custom hook names with `use`.

```typescript
// WRONG
function SearchComponent() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/search?q=${query}`)
      .then((r) => r.json())
      .then((data) => { if (!cancelled) setResults(data); });
    return () => { cancelled = true; };
  }, [query]);
  // ...
}
```

```typescript
// CORRECT
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<AsyncData<T>>({ status: 'idle' });
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fn()
      .then((data) => { if (!cancelled) setState({ status: 'success', data }); })
      .catch((error) => { if (!cancelled) setState({ status: 'error', error }); });
    return () => { cancelled = true; };
  }, deps);
  return state;
}

function SearchComponent() {
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 300);
  const results = useAsync(() => searchApi(debounced), [debounced]);
  // ...
}
```

## Repository Interface Pattern

SHALL define repository interfaces for data access. MUST depend on abstractions, not concrete data sources.

```typescript
// WRONG
async function getUser(id: string) {
  const row = await postgres.query('SELECT * FROM users WHERE id = $1', [id]);
  return row;
}
```

```typescript
// CORRECT
interface UserRepository {
  findById(id: string): Promise<User | null>;
  findAll(filter: UserFilter): Promise<readonly User[]>;
  save(user: User): Promise<void>;
  delete(id: string): Promise<boolean>;
}

class PostgresUserRepository implements UserRepository {
  constructor(private db: Database) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.db.query('SELECT * FROM users WHERE id = $1', [id]);
    return row ? UserRowSchema.parse(row) : null;
  }

  async findAll(filter: UserFilter): Promise<readonly User[]> {
    // ...
  }

  async save(user: User): Promise<void> {
    // ...
  }

  async delete(id: string): Promise<boolean> {
    // ...
  }
}
```

## Result Type for Error Handling

SHALL use a `Result<T, E>` type instead of throwing exceptions for expected failures. MUST make error handling explicit at call sites.

```typescript
// WRONG
function divide(a: number, b: number): number {
  if (b === 0) throw new Error('Division by zero');
  return a / b;
}
```

```typescript
// CORRECT
type Result<T, E = Error> =
  | { success: true; value: T }
  | { success: false; error: E };

function divide(a: number, b: number): Result<number, string> {
  if (b === 0) return { success: false, error: 'Division by zero' };
  return { success: true, value: a / b };
}

// Usage forces explicit handling
const result = divide(10, 0);
if (result.success) {
  console.log(result.value);
} else {
  console.error(result.error);
}
```

## Event Emitter Pattern

SHALL use typed event emitters for decoupled communication between modules. MUST define event maps as interfaces.

```typescript
// WRONG
const emitter = new EventEmitter();
emitter.emit('user:created', { name: 'Alice' });
emitter.on('user:created', (data: any) => { /* ... */ });
```

```typescript
// CORRECT
interface EventMap {
  'user:created': { id: string; name: string };
  'user:deleted': { id: string };
  'order:placed': { orderId: string; userId: string };
}

class TypedEmitter<T extends Record<string, unknown>> {
  private listeners = new Map<keyof T, Set<(data: any) => void>>();

  on<K extends keyof T>(event: K, handler: (data: T[K]) => void): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  emit<K extends keyof T>(event: K, data: T[K]): void {
    this.listeners.get(event)?.forEach((handler) => handler(data));
  }
}

const bus = new TypedEmitter<EventMap>();
bus.emit('user:created', { id: '1', name: 'Alice' });
const unsubscribe = bus.on('user:created', (data) => {
  console.log(data.name);
});
```

## Builder Pattern

SHALL use the builder pattern for constructing complex objects with many optional parameters. MUST return `this` from setter methods for chaining.

```typescript
// WRONG
const query = new QueryBuilder('users', true, ['name'], null, { limit: 10 }, 'AND');
```

```typescript
// CORRECT
class QueryBuilder {
  private conditions: string[] = [];
  private orderClause?: string;
  private limitClause?: number;

  constructor(private table: string) {}

  where(condition: string): this {
    this.conditions.push(condition);
    return this;
  }

  orderBy(column: string, direction: 'ASC' | 'DESC' = 'ASC'): this {
    this.orderClause = `${column} ${direction}`;
    return this;
  }

  limit(count: number): this {
    this.limitClause = count;
    return this;
  }

  build(): string {
    let sql = `SELECT * FROM ${this.table}`;
    if (this.conditions.length) sql += ` WHERE ${this.conditions.join(' AND ')}`;
    if (this.orderClause) sql += ` ORDER BY ${this.orderClause}`;
    if (this.limitClause) sql += ` LIMIT ${this.limitClause}`;
    return sql;
  }
}

const sql = new QueryBuilder('users')
  .where('active = true')
  .where('role = $1')
  .orderBy('created_at', 'DESC')
  .limit(10)
  .build();
```

## Factory Pattern

SHALL use factory functions or classes for creating variants of a type. MUST centralize object creation logic.

```typescript
// WRONG
const handler = type === 'email'
  ? { type: 'email', send: (msg: string) => emailService.send(msg), address: config.email }
  : type === 'sms'
    ? { type: 'sms', send: (msg: string) => smsService.send(msg), phone: config.phone }
    : null;
```

```typescript
// CORRECT
interface NotificationHandler {
  type: string;
  send(message: string): Promise<void>;
}

function createEmailHandler(address: string): NotificationHandler {
  return {
    type: 'email',
    send: (message) => emailService.send({ to: address, body: message }),
  };
}

function createSmsHandler(phone: string): NotificationHandler {
  return {
    type: 'sms',
    send: (message) => smsService.send({ to: phone, body: message }),
  };
}

function createHandler(config: NotificationConfig): NotificationHandler {
  switch (config.type) {
    case 'email':
      return createEmailHandler(config.address);
    case 'sms':
      return createSmsHandler(config.phone);
    default:
      throw new Error(`Unknown handler type: ${(config as { type: string }).type}`);
  }
}
```
