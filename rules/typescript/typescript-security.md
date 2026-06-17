---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

Extends: common/security.md

# TypeScript/JavaScript Security Rules

## Environment Variable Validation

MUST validate environment variables at startup using Zod. SHALL NOT access `process.env` values without validation.

```typescript
// WRONG
const dbUrl = process.env.DATABASE_URL;
const port = process.env.PORT;
```

```typescript
// CORRECT
import { z } from 'zod';

const EnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']),
});

const env = EnvSchema.parse(process.env);
export default env;
```

## No Hardcoded Secrets

MUST NOT hardcode API keys, connection strings, passwords, or tokens in source code.

```typescript
// WRONG
const apiKey = 'sk-abc123def456';
const dbConn = 'Server=prod-db;Password=admin123';
```

```typescript
// CORRECT
const apiKey = env.API_KEY;
const dbConn = env.DATABASE_URL;
```

## Input Validation with Zod

MUST validate all API inputs with Zod schemas before processing. SHALL define schemas for every request body, query parameter, and path parameter.

```typescript
// WRONG
app.post('/users', (req, res) => {
  const { name, email } = req.body;
  db.insert('users', { name, email });
});
```

```typescript
// CORRECT
const CreateUserSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
});

app.post('/users', (req, res) => {
  const parsed = CreateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten() });
  }
  db.insert('users', parsed.data);
});
```

## Parameterized Queries

MUST use parameterized queries for all database operations. SHALL NEVER concatenate user input into SQL strings.

```typescript
// WRONG
const query = `SELECT * FROM users WHERE id = '${userId}'`;
await db.execute(query);
```

```typescript
// CORRECT
const query = 'SELECT * FROM users WHERE id = $1';
await db.execute(query, [userId]);
```

## Sanitize HTML Output

MUST NOT use `dangerouslySetInnerHTML` with user input. SHALL sanitize all HTML output.

```typescript
// WRONG
<div dangerouslySetInnerHTML={{ __html: userInput }} />
```

```typescript
// CORRECT
<div>{userInput}</div>

// If HTML rendering is required:
import DOMPurify from 'dompurify';
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userInput) }} />
```

## HttpOnly Cookies for Sessions

MUST use HttpOnly, Secure, SameSite cookies for session tokens. SHALL NOT store session tokens in `localStorage` or `sessionStorage`.

```typescript
// WRONG
localStorage.setItem('token', jwtToken);
const token = localStorage.getItem('token');
```

```typescript
// CORRECT
res.cookie('session', token, {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  maxAge: 3600000,
});
```

## CSRF Protection

MUST implement CSRF protection for all state-changing requests (POST, PUT, PATCH, DELETE). SHALL validate CSRF tokens on the server.

```typescript
// WRONG
app.post('/transfer', (req, res) => {
  processTransfer(req.body);
});
```

```typescript
// CORRECT
import csrf from 'csurf';
const csrfProtection = csrf({ cookie: true });

app.get('/api/csrf-token', csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

app.post('/transfer', csrfProtection, (req, res) => {
  processTransfer(req.body);
});
```

## Content Security Policy

MUST set Content Security Policy headers. SHALL restrict script sources, style sources, and frame ancestors to the minimum required.

```typescript
// WRONG
app.use((_req, res, next) => {
  next();
});
```

```typescript
// CORRECT
import helmet from 'helmet';

app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      frameAncestors: ["'none'"],
    },
  })
);
```
