---
name: api-security
description: API security patterns covering rate limiting, CORS configuration, API key management, request validation, and response filtering to protect APIs from abuse and data leakage.
domain: security
subdomain: api-protection
origin: agentix
tags: [api-security, rate-limiting, cors, api-key, request-validation, response-filtering]
tools:
  - rate-limiter
  - cors-configurator
  - api-key-manager
  - request-validator
  - response-filter
---

# API Security Patterns

## When to Activate

- When designing or building a new API (REST, GraphQL, gRPC, WebSocket)
- When exposing an internal API to external consumers
- When reviewing API configurations for security gaps
- When configuring an API gateway or reverse proxy
- When implementing API authentication and authorization
- When responding to API abuse (scraping, credential stuffing, DDoS)
- When setting up CORS for cross-origin API access
- When managing API keys for third-party integrations

## Workflow

### Phase 1: Rate Limiting

1. Define rate limit tiers based on the consumer type and endpoint sensitivity:

   | Consumer Type | Global Limit | Burst Allowance |
   |---|---|---|
   | Anonymous | 60 req/min | 10 req/sec |
   | Authenticated (free tier) | 300 req/min | 30 req/sec |
   | Authenticated (paid tier) | 1000 req/min | 100 req/sec |
   | Internal service | 5000 req/min | 500 req/sec |
   | Admin endpoints | 20 req/min | 5 req/sec |

2. Implement rate limiting at the appropriate layer:
   - **Infrastructure layer** (reverse proxy / API gateway): global rate limits per IP or per key. Protects against volumetric abuse before traffic reaches the application.
   - **Application layer**: per-user, per-endpoint, per-resource rate limits. Enables fine-grained control based on business logic.
3. Rate limit key strategy:
   - Anonymous: client IP (with X-Forwarded-For validation to prevent spoofing)
   - Authenticated: user ID or API key (not IP — users behind NAT share IPs)
   - Per-endpoint: combine user ID + endpoint path for endpoint-specific limits
4. Rate limit response:
   - Return HTTP 429 (Too Many Requests) when the limit is exceeded.
   - Include `Retry-After` header with the time until the limit resets.
   - Include rate limit headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
   - Do not include implementation details in the error response.
5. Sliding window vs fixed window:
   - Use sliding window (or sliding window counter) for smoother enforcement.
   - Fixed window allows burst at window boundaries (2x limit at the transition).
6. Protect against distributed attacks:
   - Aggregate limits across multiple API replicas using a shared store (Redis).
   - Implement progressive penalties: repeated limit violations result in temporary IP/key blocks with increasing duration.

### Phase 2: CORS Configuration

1. Never use `Access-Control-Allow-Origin: *` for APIs that require authentication or handle sensitive data. This allows any origin to make credentialed requests.

2. Configure CORS with explicit origin allowlist:
   ```
   Access-Control-Allow-Origin: https://app.example.com
   Access-Control-Allow-Methods: GET, POST, PUT, DELETE
   Access-Control-Allow-Headers: Authorization, Content-Type
   Access-Control-Allow-Credentials: true
   Access-Control-Max-Age: 600
   ```

3. Dynamic origin validation:
   - Maintain an allowlist of permitted origins.
   - On each request, check the `Origin` header against the allowlist.
   - If the origin matches, set `Access-Control-Allow-Origin` to the exact origin (not `*`).
   - If the origin does not match, do not include CORS headers (the browser will block the request).

4. Restrict methods and headers:
   - `Access-Control-Allow-Methods`: only the methods the API actually uses.
   - `Access-Control-Allow-Headers`: only the headers the API expects. Do not allow all headers.
   - `Access-Control-Expose-Headers`: only headers the client needs to read (e.g., `X-Request-ID`, `Link`).

5. Credentials handling:
   - Only set `Access-Control-Allow-Credentials: true` if the API requires cookies or auth headers in cross-origin requests.
   - When `Allow-Credentials: true`, the `Allow-Origin` must be a specific origin (never `*`).

6. Preflight caching:
   - Set `Access-Control-Max-Age` to reduce preflight request volume (e.g., 600 seconds).
   - Do not set excessively high values; configuration changes should propagate reasonably quickly.

### Phase 3: API Key Management

1. Key generation:
   - Generate keys with sufficient entropy (minimum 256 bits, 32 bytes of randomness).
   - Use a prefix to identify the key type in logs and UI (e.g., `sk_live_`, `pk_test_`).
   - Never generate keys using predictable inputs (timestamps, user IDs, sequential counters).

2. Key storage:
   - Store only the hashed version of the API key in the database (like passwords — use SHA-256 at minimum, since API keys don't need slow hashing).
   - Store the full key only once: when it is first generated and shown to the user.
   - The full key is never retrievable after initial creation. Users must regenerate if lost.

3. Key transmission:
   - Transmit API keys in the `Authorization` header: `Authorization: Bearer sk_live_abc123...`
   - Never put API keys in URL query parameters (logged in server access logs, browser history, Referer headers).
   - If query parameter transmission is required for legacy clients (e.g., WebSocket connections), log a warning and provide a migration path.

4. Key lifecycle:
   - **Creation**: user generates key with a name and scoped permissions.
   - **Rotation**: support key rotation by issuing a replacement key before revoking the old one. Provide a grace period (24-48 hours) where both keys are valid.
   - **Revocation**: immediate invalidation. Record the revocation reason and timestamp.
   - **Expiry**: set optional expiry dates on keys. Require renewal before expiry.
   - **Audit**: log all key creation, usage, rotation, and revocation events.

5. Key scoping:
   - Assign each key a set of permissions (read, write, admin) and resource scopes (specific endpoints, specific data).
   - Apply the principle of least privilege: a key for reading analytics should not have write access to user records.
   - Support environment-specific keys (test, staging, production) that are not interchangeable.

### Phase 4: Request Validation

1. Schema enforcement:
   - Define a strict schema for every API endpoint (request body, query parameters, path parameters, headers).
   - Validate every incoming request against the schema before processing.
   - Reject requests that do not conform with HTTP 400 and a descriptive (but not exploitable) error message.

2. Content-Type enforcement:
   - Validate `Content-Type` header on requests with bodies. Only accept expected types (e.g., `application/json`).
   - Set `Accept` header handling: return 406 if the client requests an unsupported format.
   - Reject `Content-Type: text/html` on API endpoints to prevent reflected XSS in error messages.

3. Request size limits:
   - Set maximum request body size at the infrastructure layer (e.g., 1MB for JSON APIs).
   - Set maximum individual field lengths in the schema.
   - Set maximum array sizes to prevent resource exhaustion (e.g., max 100 items per batch endpoint).
   - Set maximum nesting depth for JSON payloads (e.g., max 10 levels) to prevent deep-nesting attacks.

4. Request integrity:
   - Validate required headers are present and correctly formatted.
   - For state-changing operations, require an `Idempotency-Key` header to prevent duplicate processing.
   - For sensitive operations, require a `X-Request-Signature` header with HMAC of the request body.

5. Authentication on every request:
   - Do not rely on a single authentication at the start of a session. Validate authentication on every API call.
   - Cache authentication results with a short TTL (e.g., 5 minutes) to balance performance and revocation responsiveness.

### Phase 5: Response Filtering

1. Never expose internal implementation details in API responses:
   - Remove stack traces, internal error codes, file paths, and debug information in production.
   - Return generic error messages: `{"error": "invalid_request", "message": "The request was malformed."}` instead of `{"error": "SyntaxError: Unexpected token at line 47 of /app/handlers/user.js"}`.

2. Data filtering:
   - Apply field-level filtering: only return fields the consumer is authorized to see.
   - Different consumer types may see different subsets of the same resource (e.g., public profile vs private profile).
   - Never return sensitive fields (password hashes, internal IDs, tokens) even in admin endpoints unless explicitly required and authorized.

3. Pagination and limiting:
   - Never return unbounded result sets. Always paginate with a maximum page size.
   - Default page size should be small (20-50 items). Allow clients to request larger pages up to a hard maximum (e.g., 200).
   - Use cursor-based pagination for large datasets (offset-based pagination is unreliable and slow for large offsets).

4. Response headers:
   - Set security headers on every API response:
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: DENY`
     - `Cache-Control: no-store` for authenticated responses
     - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
   - Include `X-Request-ID` for request tracing and debugging.

5. Logging and monitoring:
   - Log all API requests with: timestamp, method, path, status code, response time, request ID, authenticated user/key.
   - Do not log request bodies (may contain sensitive data) or response bodies.
   - Do not log API keys or tokens. Log only a key identifier (e.g., `sk_live_...abc`).
   - Set up alerts for anomalous patterns: spike in 401s (credential stuffing), spike in 429s (abuse), unusual endpoint access patterns.

## Decision Matrix

| API Type | Authentication | Rate Limiting | CORS | Response Filtering |
|---|---|---|---|---|
| Public read-only API | API key (optional for higher limits) | Aggressive per-IP + per-key | `Allow-Origin: *` (no credentials) | Public fields only. Pagination required. |
| Public API with auth | API key + OAuth2 Bearer token | Per-key + per-user limits | Specific origins allowlist + credentials | Filter by user scope. Pagination required. |
| Partner API | Mutual TLS + API key | Per-key limits with partner-specific quotas | Specific partner origins | Partner-specific field visibility. Pagination required. |
| Internal API | Service-to-service auth (mTLS, client assertion) | Loose per-service limits | No CORS (internal only) or specific internal origins | Full fields for authorized services. Pagination recommended. |
| Admin API | Session-based + MFA + step-up auth | Strict per-user limits (20 req/min) | Specific admin UI origins + credentials | Admin-visible fields. Audit all access. |
| WebSocket API | Authenticated HTTP upgrade + ticket validation | Message rate limit per connection | Specific origins + credentials | Filter events by subscription scope. |
| GraphQL API | OAuth2 Bearer token | Query complexity analysis + depth limiting + per-user limits | Specific origins + credentials | Field-level authorization. Query whitelisting for production. |

## Examples

### Example 1: Securing a Public REST API

```
Trigger: Launching a public API for third-party developers

1. Agent configures API gateway:
   - Rate limiting: 100 req/min per API key, 60 req/min per IP for unauthenticated
   - Request body size limit: 1MB
   - Response timeout: 30 seconds

2. Agent configures CORS:
   - Allow-Origin: dynamic based on registered app origins
   - Allow-Methods: GET, POST, PUT, DELETE
   - Allow-Headers: Authorization, Content-Type, X-Request-ID
   - Allow-Credentials: true (for cookie-based sessions)
   - Max-Age: 600

3. Agent implements API key management:
   - Key generation: 256-bit random, prefixed with app environment
   - Key hashing: SHA-256 stored in database
   - Key scoping: read, write, admin per resource type
   - Key rotation: grace period of 48 hours

4. Agent implements response filtering:
   - Public API: only public fields returned
   - Error responses: generic messages, no stack traces
   - Pagination: cursor-based, default 20, max 100

5. Agent sets up monitoring:
   - Alert on >10% increase in 4xx responses
   - Alert on API key usage from new IP ranges
   - Daily report on top consumers by request volume
```

### Example 2: Securing an Internal Service-to-Service API

```
Trigger: Building an internal API for microservice communication

1. Agent configures mutual TLS:
   - Each service has a client certificate issued by the internal CA.
   - API gateway validates client certificate on every request.
   - Certificate rotation automated via cert-manager.

2. Agent implements service-level rate limiting:
   - Per-service limits based on expected traffic patterns
   - Shared Redis store for distributed rate limit counting
   - Circuit breaker pattern: if a service exceeds limits consistently, circuit opens

3. Agent configures CORS:
   - Not applicable (internal, no browser clients)
   - Block any request with Origin header from external IPs

4. Agent implements request validation:
   - gRPC schema validation (protobuf definitions)
   - Maximum message size: 4MB
   - Required headers: X-Request-ID, X-Service-Name, X-Trace-ID

5. Agent sets up observability:
   - Distributed tracing via trace headers
   - Structured logging with service context
   - Metrics: request rate, latency, error rate by endpoint
```

### Example 3: Rate Limiting Under Attack

```
Trigger: Observing credential stuffing attack (spike in 401 responses)

1. Agent detects anomaly: 401 response rate increased 500% in the last 5 minutes.
2. Agent identifies pattern: all requests target POST /api/login from rotating IPs with different credentials.
3. Agent applies progressive rate limiting:
   - Immediate: reduce global login endpoint limit to 5 req/min per IP
   - Short-term: add CAPTCHA requirement after 3 failed login attempts per IP
   - Medium-term: block IPs with >10 failed logins in 10 minutes for 1 hour
4. Agent notifies security team with attack details.
5. Agent adds monitoring rule: alert if 401 rate exceeds 2x baseline for any 5-minute window.
6. Agent documents the incident and the response actions for post-mortem review.
```

## Anti-Patterns

- **No rate limiting**: An API without rate limiting is vulnerable to abuse, scraping, credential stuffing, and denial-of-service. Rate limiting is not optional for any API exposed to untrusted consumers.

- **Wildcard CORS**: `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true` is invalid per spec, but `Access-Control-Allow-Origin: *` without credentials still allows any origin to read non-authenticated API responses. Always use an explicit origin allowlist.

- **API keys in URLs**: Query parameter API keys are logged in server access logs, browser history, proxy logs, and Referrer headers. Use the `Authorization` header. If you must support URL-based keys for legacy clients (e.g., WebSocket), provide a migration timeline and use short-lived tokens.

- **Returning different error messages for "user not found" vs "wrong password"**: This allows user enumeration, which is the first step in credential stuffing attacks. Return the same error message for both cases: "invalid credentials."

- **No request size limits**: Without limits, an attacker can send extremely large payloads to exhaust server memory, CPU, or storage. Set limits at every layer: reverse proxy, application framework, and schema validation.

- **Exposing internal errors in API responses**: Stack traces, SQL errors, file paths, and debug information in error responses give attackers insight into the application's internals, making further attacks easier. Return generic errors and log the details server-side.

- **Single authentication for all endpoints**: Using the same API key or token for read and write operations, for user-facing and admin endpoints. Scope authentication and authorization to the minimum required for each endpoint.

- **Ignoring WebSocket security**: WebSocket connections are often excluded from the same security controls applied to HTTP endpoints. Apply authentication on upgrade, validate message schemas, rate-limit messages per connection, and filter events by authorization scope.

- **Caching authenticated API responses**: Caching responses that contain user-specific data at any layer (CDN, reverse proxy, browser) without proper `Cache-Control` and `Vary` headers can leak one user's data to another. Set `Cache-Control: no-store` for authenticated responses.

- **Not logging and monitoring API access**: Without logs, you cannot detect abuse, investigate incidents, or measure API usage. Log method, path, status, user/key identifier, and response time for every request. Do not log sensitive data.
