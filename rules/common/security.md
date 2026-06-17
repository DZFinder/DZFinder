# Universal Security Rules

## Pre-Commit Security Checklist

Every commit MUST pass the following checklist. If any item fails, the commit MUST NOT proceed.

- [ ] No hardcoded secrets, API keys, passwords, or tokens in source code
- [ ] All user input is validated and sanitized at entry points
- [ ] SQL queries use parameterized statements — no string interpolation
- [ ] Dynamic content rendered in HTML is properly encoded/escaped
- [ ] State-changing requests include CSRF protection (tokens, SameSite cookies)
- [ ] Authentication and authorization checks are enforced on every protected endpoint
- [ ] Rate limiting is applied to all publicly exposed endpoints
- [ ] Error responses do not leak internal details (stack traces, DB schemas, file paths)

---

## Secret Management

- MUST store secrets exclusively in environment variables or a dedicated secrets manager.
- MUST validate that all required secrets are present at application startup. If a secret is missing, the application MUST fail to start with a clear error message.
- NEVER log, print, or expose secrets in error messages, debug output, or API responses.
- NEVER commit `.env` files or secret configuration to version control.
- MUST use different secrets per environment (development, staging, production).

### WRONG

```js
const API_KEY = 'sk-abc123secretkey';
const dbPassword = 'p@ssw0rd!';

function connect() {
  console.log(`Connecting with password: ${dbPassword}`);
}

app.listen(3000);
// No startup validation — missing secrets cause runtime errors later
```

### CORRECT

```js
const API_KEY = process.env.API_KEY;
const DB_PASSWORD = process.env.DB_PASSWORD;

function validateSecrets() {
  const required = ['API_KEY', 'DB_PASSWORD'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required secrets: ${missing.join(', ')}`);
  }
}

validateSecrets();

function connect() {
  console.log('Connecting to database...');
  // Password is never logged
}

app.listen(3000);
```

---

## Security Response Protocol

When a security vulnerability is discovered, MUST follow this protocol without deviation:

1. **STOP** — Cease the activity that triggered the vulnerability. Do not attempt workarounds.
2. **ASSESS** — Determine severity and blast radius. Identify what data or systems are affected.
3. **FIX** — Implement a targeted fix. Do not refactor surrounding code during a security fix.
4. **VERIFY** — Write a test that reproduces the vulnerability, confirm the fix resolves it.
5. **REVIEW** — Have at least one other developer review the fix before merging.

NEVER push a security fix directly to production without review.

---

## Input Sanitization

MUST sanitize all input at system boundaries — API endpoints, CLI arguments, file imports, message consumers.

- NEVER trust client-side validation as the sole defense.
- MUST apply allowlist validation (accepted values) over denylist validation (blocked values).
- MUST enforce type, length, and format constraints on all external input.
- MUST encode output appropriate to the context (HTML, URL, JavaScript, SQL).

### WRONG

```js
app.post('/search', (req, res) => {
  const query = req.body.query; // no validation
  db.query(`SELECT * FROM products WHERE name LIKE '%${query}%'`);
  // SQL injection + no input validation
});

app.get('/profile', (req, res) => {
  const name = req.query.name;
  res.send(`<h1>Welcome, ${name}</h1>`);
  // XSS — unescaped user input in HTML
});
```

### CORRECT

```js
app.post('/search', (req, res) => {
  const { query } = req.body;
  if (!query || typeof query !== 'string' || query.length > 200) {
    return res.status(400).json({ error: 'Invalid search query' });
  }
  db.query('SELECT * FROM products WHERE name LIKE ?', [`%${query}%`]);
});

app.get('/profile', (req, res) => {
  const name = escapeHtml(req.query.name || 'Guest');
  res.send(`<h1>Welcome, ${name}</h1>`);
});
```

---

## Output Encoding

MUST encode all dynamic content before rendering or transmitting it.

- HTML context → HTML entity encoding
- JavaScript context → JavaScript escaping
- URL context → URL encoding
- SQL context → parameterized queries (never string concatenation)
- JSON API responses → proper Content-Type headers and JSON serialization

### WRONG

```js
res.send(`<div>${userInput}</div>`);
res.redirect(`/dashboard?ref=${userRef}`);
element.innerHTML = `<span>${data.label}</span>`;
```

### CORRECT

```js
res.send(`<div>${escapeHtml(userInput)}</div>`);
res.redirect(`/dashboard?ref=${encodeURIComponent(userRef)}`);
element.textContent = data.label;
```

---

## Dependency Security

- MUST audit every new dependency before adding it. Check for known vulnerabilities, maintenance status, and license compatibility.
- MUST pin exact versions in lockfiles. NEVER use floating versions (`^`, `~`, `*`) for production dependencies.
- MUST review transitive dependencies. If a direct dependency pulls in a vulnerable sub-dependency, find an alternative.
- MUST run `npm audit` / `pip audit` / equivalent before every release.
- MUST remove unused dependencies promptly.

### WRONG

```json
{
  "dependencies": {
    "express": "^4.18.0",
    "lodash": "*",
    "some-unmaintained-lib": "1.0.0"
  }
}
```

### CORRECT

```json
{
  "dependencies": {
    "express": "4.21.0"
  }
}
```

Audit command before every release:

```bash
npm audit --production
# Fix or replace any vulnerabilities found before proceeding
```

---

## Authentication & Authorization

- MUST authenticate every request to a protected resource.
- MUST authorize based on the principle of least privilege.
- NEVER rely solely on obscuring endpoints for security ("security through obscurity").
- MUST use time-limited tokens with clear expiration.
- MUST invalidate sessions on password change and logout.

### WRONG

```js
app.get('/admin/users', (req, res) => {
  // No auth check — endpoint is "hidden" but accessible
  const users = db.findAllUsers();
  res.json(users);
});

app.delete('/users/:id', (req, res) => {
  // No authorization — any authenticated user can delete any account
  db.deleteUser(req.params.id);
  res.json({ success: true });
});
```

### CORRECT

```js
app.get('/admin/users', authenticate, authorize('admin'), (req, res) => {
  const users = db.findAllUsers();
  res.json(users);
});

app.delete('/users/:id', authenticate, authorize('admin'), (req, res) => {
  db.deleteUser(req.params.id);
  res.json({ success: true });
});
```

---

## Error Leakage Prevention

MUST ensure error responses do not expose internal system details to clients.

- NEVER include stack traces in production error responses.
- NEVER include database query text, file paths, or internal IPs in error responses.
- MUST return generic error messages to clients while logging full details server-side.
- MUST set appropriate HTTP status codes.

### WRONG

```js
app.use((err, req, res, next) => {
  res.status(500).json({
    error: err.message,
    stack: err.stack,
    query: err.query,
  });
});
```

### CORRECT

```js
app.use((err, req, res, next) => {
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
  });
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  });
});
```
