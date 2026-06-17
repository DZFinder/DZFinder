---
name: express-patterns
description: Express.js backend patterns covering middleware composition, error handling, route organization, request validation, and security middleware stacks.
domain: framework
subdomain: express
origin: agentix
tags: [express, expressjs, middleware-composition, route-organization, error-handling, security-middleware]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# Express.js Backend Patterns

## When to Activate

Activate this skill when building or maintaining an Express.js server. Specifically when:

- Structuring middleware chains for route handlers
- Implementing centralized error handling
- Organizing routes across modules
- Adding request validation layers
- Configuring security middleware (helmet, cors, rate-limiting)
- Refactoring a monolithic Express application

## Workflow

1. **Define middleware stack** — Determine which middleware applies globally vs. per-route.
2. **Organize routes** — Split routes into domain-specific modules using `express.Router()`.
3. **Add validation** — Place schema validation middleware before handlers.
4. **Implement error middleware** — Add a catch-all error handler as the last middleware.
5. **Apply security stack** — Layer helmet, CORS, rate limiting, and sanitization.
6. **Test** — Verify middleware order, error propagation, and response consistency.

## Decision Matrix

### Route Type → Middleware Chain

| Route Type       | Middleware Chain                                                           |
|-----------------|---------------------------------------------------------------------------|
| Public read      | `cors` → `rateLimit` → `handler`                                         |
| Public write     | `cors` → `rateLimit` → `validate` → `sanitize` → `handler`               |
| Authenticated    | `cors` → `rateLimit` → `authenticate` → `authorize` → `handler`          |
| Admin-only       | `cors` → `rateLimit` → `authenticate` → `authorize(admin)` → `validate` → `handler` |
| File upload      | `cors` → `authenticate` → `multer` → `validate` → `handler`              |

### Error Handling Strategy

| Error Type            | Response Code | Handling Pattern                          |
|----------------------|---------------|-------------------------------------------|
| Validation failure   | 400           | Validation middleware → next(error)       |
| Authentication fail  | 401           | Auth middleware → next(error)             |
| Authorization fail   | 403           | Authorize middleware → next(error)        |
| Not found            | 404           | Catch-all route → next(error)            |
| Conflict / duplicate | 409           | Handler → next(error)                     |
| Unhandled / unknown  | 500           | Error middleware → log + generic response |

## Examples

### Middleware Composition

```ts
// src/middleware/validate.ts
import { ZodSchema, ZodError } from 'zod';
import { Request, Response, NextFunction } from 'express';

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ errors: err.flatten().fieldErrors });
        return;
      }
      next(err);
    }
  };
}
```

### Error Handling Middleware

```ts
// src/middleware/error-handler.ts
import { Request, Response, NextFunction } from 'express';

interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  const statusCode = err.statusCode ?? 500;

  if (statusCode === 500) {
    console.error('[Unhandled Error]', err);
  }

  res.status(statusCode).json({
    error: {
      message: statusCode === 500 ? 'Internal server error' : err.message,
      code: err.code,
    },
  });
}
```

### Route Organization

```ts
// src/routes/users.ts
import { Router } from 'express';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { createUserSchema, updateUserSchema } from '../schemas/user';

const router = Router();

router.get('/', authenticate, authorize('admin'), listUsers);
router.get('/:id', authenticate, getUser);
router.post('/', validate(createUserSchema), createUser);
router.patch('/:id', authenticate, validate(updateUserSchema), updateUser);
router.delete('/:id', authenticate, authorize('admin'), deleteUser);

export default router;
```

```ts
// src/app.ts
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { errorHandler } from './middleware/error-handler';
import usersRouter from './routes/users';
import postsRouter from './routes/posts';

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
app.use(express.json());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

app.use('/users', usersRouter);
app.use('/posts', postsRouter);

app.use(errorHandler);

export default app;
```

### Async Handler Wrapper

```ts
// src/utils/async-handler.ts
import { Request, Response, NextFunction } from 'express';

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

export function asyncHandler(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
```

```ts
// Usage in route
router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await userService.findById(req.params.id);
    if (!user) {
      const err = new Error('User not found');
      (err as any).statusCode = 404;
      throw err;
    }
    res.json(user);
  }),
);
```

### Security Middleware Stack

```ts
// src/middleware/security.ts
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';

export function applySecurity(app: express.Application) {
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
  app.use(mongoSanitize());
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  }));
}
```

## Anti-Patterns

| Anti-Pattern                                  | Why It's Harmful                                        | Correct Approach                                        |
|----------------------------------------------|---------------------------------------------------------|---------------------------------------------------------|
| Monolithic router (all routes in one file)   | Unmaintainable as app grows; merge conflicts            | Split into domain routers with `express.Router()`       |
| No error handling middleware                 | Unhandled rejections crash the process; leaking stack traces | Add centralized error handler as last middleware       |
| Synchronous handlers blocking the event loop | Degrades throughput; freezes all requests               | Use async/await with wrapper; offload CPU work          |
| Ignoring `next(err)` in middleware           | Errors silently swallowed; client hangs                  | Always call `next(err)` to propagate to error handler   |
| Validation inside route handlers             | Duplicated logic; hard to test; inconsistent responses  | Extract into reusable validation middleware              |
| Sending responses from middleware            | Breaks single responsibility; hard to trace responses   | Middleware should transform/request; handlers respond    |
| No rate limiting on public endpoints         | Vulnerable to brute force and DDoS                      | Apply `express-rate-limit` to all public routes         |
