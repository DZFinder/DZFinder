# Universal Architectural Patterns

## Repository Pattern for Data Access

MUST use the Repository pattern to encapsulate all data access logic. Business logic MUST NEVER directly construct queries or interact with data stores.

- Repository interfaces MUST define data operations in domain terms, not storage terms.
- Repository implementations MUST handle all storage-specific details (query construction, connection management, mapping).
- MUST make repositories interchangeable — swapping data stores MUST NOT require changes to business logic.

### WRONG

```js
class OrderService {
  processOrder(orderId) {
    const rows = db.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    const order = rows[0];
    order.status = 'processed';
    db.query('UPDATE orders SET status = ? WHERE id = ?', [order.status, orderId]);
  }
}
```

### CORRECT

```js
class OrderRepository {
  async findById(id) {
    const rows = await db.query('SELECT * FROM orders WHERE id = ?', [id]);
    return this.toDomain(rows[0]);
  }

  async updateStatus(id, status) {
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
  }

  toDomain(row) {
    return { id: row.id, status: row.status, items: row.items };
  }
}

class OrderService {
  constructor(orderRepository) {
    this.orderRepository = orderRepository;
  }

  async processOrder(orderId) {
    const order = await this.orderRepository.findById(orderId);
    order.status = 'processed';
    await this.orderRepository.updateStatus(orderId, order.status);
  }
}
```

---

## API Response Envelope

MUST use a consistent response envelope for all API responses:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {}
}
```

| Field | Type | Description |
|---|---|---|
| `success` | boolean | Whether the operation succeeded |
| `data` | any | The response payload (null on error) |
| `error` | object or null | Error details: `{ code, message }` — null on success |
| `meta` | object | Pagination, request metadata, or timing info |

### WRONG

```js
app.get('/users/:id', (req, res) => {
  const user = db.findUser(req.params.id);
  if (user) {
    res.json(user); // raw data, inconsistent shape
  } else {
    res.status(404).json({ msg: 'not found' }); // different shape
  }
});
```

### CORRECT

```js
app.get('/users/:id', (req, res) => {
  const user = db.findUser(req.params.id);
  if (user) {
    res.json({
      success: true,
      data: user,
      error: null,
      meta: { requestId: req.id },
    });
  } else {
    res.status(404).json({
      success: false,
      data: null,
      error: { code: 'USER_NOT_FOUND', message: 'User does not exist' },
      meta: { requestId: req.id },
    });
  }
});
```

Paginated responses:

```json
{
  "success": true,
  "data": [{ "id": 1, "name": "Alice" }],
  "error": null,
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 45,
    "totalPages": 3
  }
}
```

---

## Dependency Injection

MUST use dependency injection over hard-coded dependencies.

- Constructor injection is PREFERRED for required dependencies.
- MUST accept dependencies as parameters rather than importing or creating them internally.
- MUST make dependencies explicit — hidden dependencies make testing and maintenance difficult.

### WRONG

```js
class NotificationService {
  send(message) {
    const emailClient = new SendGridClient(process.env.SENDGRID_KEY);
    const logger = new WinstonLogger();
    emailClient.send(message);
    logger.info('Notification sent');
  }
}
// Cannot test without real SendGrid; cannot swap email provider
```

### CORRECT

```js
class NotificationService {
  constructor(emailClient, logger) {
    this.emailClient = emailClient;
    this.logger = logger;
  }

  send(message) {
    this.emailClient.send(message);
    this.logger.info('Notification sent');
  }
}

// Production wiring
const service = new NotificationService(
  new SendGridClient(process.env.SENDGRID_KEY),
  new Logger()
);

// Test wiring
const service = new NotificationService(
  mockEmailClient,
  mockLogger
);
```

---

## Interface Segregation

MUST define small, focused interfaces. Clients MUST NOT be forced to depend on methods they do not use.

- AVOID "god interfaces" that bundle unrelated operations.
- MUST split large interfaces into role-specific interfaces.
- Each interface MUST represent a single role or capability.

### WRONG

```js
class IDataAccess {
  findUser(id) {}
  saveUser(user) {}
  deleteOrder(id) {}
  findProduct(sku) {}
  generateReport(params) {}
  sendNotification(message) {}
}
// Consumers of user data also depend on order, product, report, and notification methods
```

### CORRECT

```js
class IUserRepository {
  findById(id) {}
  save(user) {}
}

class IOrderRepository {
  findById(id) {}
  delete(id) {}
}

class IProductRepository {
  findBySku(sku) {}
}

class IReportService {
  generate(params) {}
}

class INotificationService {
  send(message) {}
}
```

---

## Error Result Type over Thrown Exceptions for Expected Failures

MUST return error result objects for expected, recoverable failures. MUST reserve thrown exceptions for truly unexpected, unrecoverable errors.

- Expected failures: validation errors, not-found errors, business rule violations, rate limits.
- Unexpected errors: null pointer exceptions, out-of-memory, network timeouts, database corruption.

### WRONG

```js
function divide(a, b) {
  if (b === 0) {
    throw new Error('Division by zero'); // expected failure thrown as exception
  }
  return a / b;
}

function findUser(id) {
  const user = db.findById(id);
  if (!user) {
    throw new NotFoundError('User not found'); // expected failure
  }
  return user;
}

// Callers must use try/catch for normal control flow
try {
  const user = findUser(id);
} catch (e) {
  if (e instanceof NotFoundError) {
    // expected path, not exceptional
  }
}
```

### CORRECT

```js
function divide(a, b) {
  if (b === 0) {
    return { ok: false, error: { code: 'DIVISION_BY_ZERO', message: 'Cannot divide by zero' } };
  }
  return { ok: true, value: a / b };
}

function findUser(id) {
  const user = db.findById(id);
  if (!user) {
    return { ok: false, error: { code: 'USER_NOT_FOUND', message: 'User does not exist' } };
  }
  return { ok: true, value: user };
}

// Callers handle results naturally
const result = findUser(id);
if (!result.ok) {
  handleMissingUser(result.error);
  return;
}
const user = result.value;
```

---

## Configuration via Environment with Startup Validation

MUST load all configuration from environment variables. MUST validate configuration at startup — never at runtime.

- MUST define a configuration schema with types, defaults, and validation rules.
- MUST fail fast at startup if required configuration is missing or invalid.
- MUST NOT read environment variables directly in business logic.
- MUST provide a single configuration object to the application.

### WRONG

```js
function connectDatabase() {
  const host = process.env.DB_HOST; // read at runtime, no validation
  const port = process.env.DB_PORT; // could be undefined or non-numeric
  return db.connect(host, port);
}

function sendEmail(to, body) {
  const apiKey = process.env.EMAIL_API_KEY; // scattered across codebase
  return emailClient.send(apiKey, to, body);
}
```

### CORRECT

```js
function loadConfig() {
  const config = {
    db: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT, 10),
      name: process.env.DB_NAME,
    },
    email: {
      apiKey: process.env.EMAIL_API_KEY,
      fromAddress: process.env.EMAIL_FROM || 'noreply@example.com',
    },
    server: {
      port: parseInt(process.env.PORT, 10) || 3000,
    },
  };

  validateConfig(config);
  return Object.freeze(config);
}

function validateConfig(config) {
  const errors = [];

  if (!config.db.host) errors.push('DB_HOST is required');
  if (!config.db.port || isNaN(config.db.port)) errors.push('DB_PORT must be a valid number');
  if (!config.db.name) errors.push('DB_NAME is required');
  if (!config.email.apiKey) errors.push('EMAIL_API_KEY is required');

  if (errors.length > 0) {
    throw new Error(`Configuration errors:\n${errors.join('\n')}`);
  }
}

const config = loadConfig(); // fails fast at startup

// Application uses the validated, frozen config object
function connectDatabase() {
  return db.connect(config.db.host, config.db.port, config.db.name);
}
```

---

## Structured Logging

MUST log structured data (JSON objects). NEVER use formatted string messages for log entries.

- MUST include a timestamp, log level, and message in every log entry.
- MUST include contextual data (request ID, user ID, operation) as structured fields.
- MUST NOT include sensitive data (passwords, tokens, PII) in log entries.
- PREFER log levels: `error` > `warn` > `info` > `debug` > `trace`.

### WRONG

```js
console.log(`User ${userId} logged in from ${ip}`);
console.log(`Order ${orderId} failed: ${error.message}`);
console.log(`Processing took ${elapsed}ms for ${count} items`);
```

### CORRECT

```js
logger.info({
  message: 'User logged in',
  userId: userId,
  sourceIp: ip,
  timestamp: new Date().toISOString(),
});

logger.error({
  message: 'Order processing failed',
  orderId: orderId,
  error: { code: error.code, message: error.message },
  timestamp: new Date().toISOString(),
});

logger.debug({
  message: 'Processing complete',
  elapsedMs: elapsed,
  itemCount: count,
  timestamp: new Date().toISOString(),
});
```

Example structured log output:

```json
{
  "level": "info",
  "message": "User logged in",
  "userId": "usr_abc123",
  "sourceIp": "192.168.1.1",
  "timestamp": "2024-06-15T10:30:00.000Z",
  "requestId": "req_xyz789"
}
```
