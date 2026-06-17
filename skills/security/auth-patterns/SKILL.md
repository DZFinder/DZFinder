---
name: auth-patterns
description: Authentication and authorization patterns including session management, token handling, OAuth2/OIDC flows, RBAC/ABAC models, and MFA implementation with secure defaults.
domain: security
subdomain: authentication
origin: agentix
tags: [auth-patterns, oauth2, oidc, session-management, rbac, abac, mfa]
tools:
  - session-manager
  - token-handler
  - oauth-client
  - rbac-engine
  - mfa-provider
---

# Authentication and Authorization Patterns

## When to Activate

- When building login, signup, password reset, or session management flows
- When implementing API authentication (token-based, key-based, certificate-based)
- When designing permission models (who can access what)
- When integrating with identity providers (OAuth2, OIDC, SAML)
- When adding multi-factor authentication (MFA)
- When reviewing auth-related code for security vulnerabilities
- When migrating from one auth pattern to another (e.g., session cookies to JWT, password-based to passwordless)
- When implementing service-to-service authentication

## Workflow

### Phase 1: Authentication Design

Select the authentication pattern based on the application type and threat model.

#### Session-Based Authentication (Server-Side Sessions)

1. Use for traditional web applications with server-rendered pages.
2. Implementation:
   - Generate a cryptographically random session ID (minimum 128 bits of entropy).
   - Store session data server-side (in-memory store, Redis, database).
   - Send session ID to client exclusively in a cookie with:
     - `Secure` flag (HTTPS only)
     - `HttpOnly` flag (no JavaScript access)
     - `SameSite=Strict` or `SameSite=Lax` (CSRF protection)
     - Appropriate `Path` and `Domain` scoping
   - Regenerate session ID on login (session fixation prevention) and on privilege level change.
3. Session lifecycle:
   - Idle timeout: invalidate after 15-30 minutes of inactivity.
   - Absolute timeout: invalidate after 8-24 hours regardless of activity.
   - Provide explicit logout that destroys the server-side session.
4. Session storage:
   - Do not store sensitive data in the session cookie itself.
   - For distributed deployments, use a shared session store (Redis, database) or sticky sessions.

#### Token-Based Authentication (JWT and Opaque Tokens)

1. Use for SPAs, mobile apps, and API-first architectures.
2. **Access tokens** (short-lived):
   - Lifetime: 5-15 minutes.
   - Use opaque tokens (random strings, validated by lookup) or JWT.
   - If JWT: include minimal claims (`sub`, `iss`, `aud`, `exp`, `iat`, `scope`). Never include sensitive data.
   - If JWT: sign with a strong algorithm (RS256, ES256). Never use `none` algorithm. Never use symmetric signing with a shared secret across services unless all services are equally trusted.
3. **Refresh tokens** (long-lived):
   - Lifetime: 7-30 days (configurable, shorter for higher security).
   - Must be opaque random strings stored in a database with user association.
   - Implement rotation: each use issues a new refresh token and invalidates the old one.
   - Detect reuse: if a refresh token is used twice, revoke the entire token family (indicates theft).
   - Transmit only via secure, HttpOnly cookie or secure channel (never localStorage).
4. Token storage on the client:
   - Web: HttpOnly Secure SameSite cookie (preferred) or in-memory only (not localStorage, not sessionStorage for sensitive tokens).
   - Mobile: secure enclave / keychain / keystore (never plaintext in shared preferences).
   - Never embed tokens in URLs (logging and Referer header leakage).

#### OAuth2 / OIDC Flows

1. **Authorization Code Flow** (for server-side web apps):
   - Use with PKCE (Proof Key for Code Exchange) always, even for confidential clients.
   - Validate `state` parameter to prevent CSRF.
   - Validate `redirect_uri` against an exact allowlist (no wildcards, no open redirects).
   - Exchange authorization code for tokens via server-to-server call (client secret or client assertion).
2. **Authorization Code Flow with PKCE** (for SPAs and mobile apps):
   - Generate a cryptographically random `code_verifier` (43-128 chars).
   - Compute `code_challenge = BASE64URL(SHA256(code_verifier))`.
   - Send `code_challenge` and `code_challenge_method=S256` in the authorization request.
   - Send `code_verifier` in the token exchange request.
   - Never use `code_challenge_method=plain`.
3. **Client Credentials Flow** (for service-to-service):
   - Use for machine-to-machine communication with no user context.
   - Authenticate with client assertion (JWT signed with private key) or client secret.
   - Tokens are short-lived and scoped to the service's permissions.
4. **Device Authorization Flow** (for CLI and IoT devices):
   - Use for devices without a browser or limited input capability.
5. Never use:
   - Implicit flow (deprecated, token exposed in URL fragment)
   - Resource Owner Password Credentials flow (deprecated, credentials exposed to the client)

### Phase 2: Authorization Design

#### Role-Based Access Control (RBAC)

1. Define roles as named collections of permissions:
   - Roles should reflect job functions, not organizational hierarchy (e.g., `document-editor`, not `senior-developer`).
   - Assign users to roles. Permissions are derived from role membership.
2. Implementation:
   - Store role assignments in a centralized store (database, identity provider groups).
   - Evaluate permissions at the point of use (do not cache authorization decisions across request boundaries unless using a purpose-built cache with invalidation).
   - Apply the principle of least privilege: default to no access, grant only what is needed.
3. Role hierarchy:
   - Support role inheritance where appropriate (e.g., `admin` inherits all `editor` permissions).
   - Do not create deeply nested hierarchies (max 3 levels). Deep hierarchies become difficult to audit and reason about.

#### Attribute-Based Access Control (ABAC)

1. Use when access decisions depend on dynamic attributes beyond role membership:
   - User attributes (department, clearance level, location)
   - Resource attributes (classification, owner, creation date)
   - Environment attributes (time of day, network zone, device posture)
2. Implementation:
   - Define policies as rules: `IF user.clearance >= resource.classification AND user.department == resource.ownerDept THEN ALLOW`
   - Use a policy engine (OPA, Cedar, custom) to evaluate policies at request time.
   - Log all policy evaluations for audit.
3. Combine with RBAC: use roles for coarse-grained access and ABAC for fine-grained decisions within a role.

#### Permission Enforcement

1. Enforce at every layer:
   - API gateway: route-level checks (is this user authenticated? does their role allow this route?)
   - Application logic: resource-level checks (does this user own or have access to this specific resource?)
   - Data layer: query-level filtering (only return rows the user is authorized to see)
2. Centralize authorization logic in a dedicated module or service. Do not scatter permission checks across business logic.
3. Fail closed: if the authorization check cannot be evaluated (error, timeout), deny access.

### Phase 3: Multi-Factor Authentication (MFA)

1. Support multiple MFA factors and allow users to choose:
   - **TOTP** (Time-based One-Time Password): standard, widely supported. Use a proven library for TOTP generation and validation.
   - **WebAuthn/FIDO2**: phishing-resistant hardware or platform authenticators. Preferred for high-security contexts.
   - **Push notification**: convenient but vulnerable to MFA fatigue attacks. Require number matching or transaction details in the push.
   - **SMS**: lowest security, vulnerable to SIM swapping. Discourage or disallow for high-security applications.
2. MFA enrollment:
   - Require MFA setup during initial account configuration or after first login.
   - Provide recovery codes (single-use, stored securely by the user) as a backup.
   - Allow multiple MFA devices to prevent lockout.
3. MFA enforcement:
   - Step-up authentication: require MFA re-verification for high-sensitivity actions (password change, large transfers, admin operations).
   - Session re-authentication: prompt for MFA when session is old or context changes (new device, new IP, new location).
4. Rate limit MFA attempts to prevent brute force. Lock the account or introduce exponential backoff after 5 failed MFA attempts.

### Phase 4: Secure Defaults and Hardening

1. **Password storage**: Use Argon2id (preferred) or bcrypt with a work factor that targets ~250ms verification time. Never store plaintext, reversible encryption, MD5, SHA-1, or SHA-256 (without salt and iteration).
2. **Password policy**: Minimum 12 characters. Do not enforce arbitrary complexity rules (must contain uppercase, number, symbol). Check against breached password lists (HaveIBeenPwned). Set a maximum length to prevent denial-of-service via expensive hashing (~128 chars).
3. **Account lockout**: Lock after 5-10 failed attempts for 15-30 minutes. Use exponential backoff. Do not reveal whether the account exists in lockout messages.
4. **Credential recovery**: Time-limited, single-use tokens sent to a verified channel. Tokens expire in 15-60 minutes. Invalidate all existing sessions after password change.
5. **Login security**: Do not reveal whether a username/email exists ("invalid username or password" for both cases). Log failed attempts. Notify user of login from new devices/locations.

## Decision Matrix

| Auth Requirement | Recommended Pattern | Alternatives |
|---|---|---|
| Traditional web app (server-rendered) | Session-based auth with secure cookies | — |
| SPA consuming APIs | Authorization Code Flow with PKCE + opaque access tokens in HttpOnly cookies | JWT access tokens in memory (short-lived) + refresh rotation |
| Mobile app | Authorization Code Flow with PKCE + secure storage (keychain/keystore) | — |
| Service-to-service | Client Credentials Flow with client assertion (signed JWT) | Mutual TLS (mTLS) |
| CLI tool | Device Authorization Flow | Personal access tokens (scoped, rotation-enforced) |
| High-security admin access | Session-based + WebAuthn MFA + step-up auth | — |
| Public read-only API | API key (rate-limited, no user context) | — |
| Third-party integration | OAuth2 with scoped tokens | API key for simple read-only use cases |
| Multi-tenant SaaS | OIDC with per-tenant identity provider | Federated SAML for enterprise tenants |
| Real-time WebSocket | Authenticated HTTP upgrade + token validation on connect | Ticket-based (obtain ticket via authenticated HTTP, present on WS connect) |

## Examples

### Example 1: Implementing Login with Session Auth

```
Trigger: Building a login endpoint for a server-rendered web app

1. Agent implements POST /login:
   - Validate email and password against stored hash (Argon2id).
   - On success: regenerate session ID, store user ID and role in server-side session.
   - Set cookie: session_id, Secure, HttpOnly, SameSite=Lax, Path=/.
   - On failure: return generic "invalid credentials" message, increment failed attempt counter.

2. Agent implements auth middleware:
   - On every request: look up session ID from cookie, load session data.
   - If session exists and not expired: attach user context to request.
   - If session expired or missing: redirect to login (web) or return 401 (API).

3. Agent implements POST /logout:
   - Destroy server-side session.
   - Clear session cookie (set Max-Age=0).
   - Redirect to login page.
```

### Example 2: Implementing RBAC with Policy Checks

```
Trigger: Building a document management system with role-based permissions

1. Agent defines roles:
   - viewer: can read documents in assigned projects
   - editor: can create and edit documents in assigned projects
   - admin: can manage project membership and settings

2. Agent implements authorization middleware:
   def check_permission(user, action, resource):
     role = get_role(user, resource.project_id)
     if action in ROLE_PERMISSIONS[role]:
       return ALLOW
     return DENY

3. Agent applies at every layer:
   - API route: check user has required role for this endpoint
   - Resource handler: check user has access to this specific project
   - Database query: filter by project_id where user has membership

4. Agent fails closed: any error in permission evaluation results in DENY.
```

### Example 3: Implementing MFA with TOTP

```
Trigger: Adding TOTP-based MFA to an existing auth system

1. Agent implements MFA enrollment:
   - Generate random TOTP secret (160 bits).
   - Display secret as QR code (otpauth:// URI).
   - Require user to verify by entering a valid TOTP code before enabling.
   - Generate and display single-use recovery codes.

2. Agent modifies login flow:
   - Step 1: validate username and password (primary factor).
   - Step 2: if MFA enabled, prompt for TOTP code.
   - Validate TOTP code: check current window ±1 (3 windows) to account for clock skew.
   - On failure: increment MFA attempt counter. Lock after 5 failures.
   - On success: issue session/token. Log successful MFA auth.

3. Agent implements step-up auth:
   - For sensitive actions, require re-entry of TOTP code even if session is active.
   - Store step-up auth timestamp in session; require re-verification after 15 minutes.
```

## Anti-Patterns

- **Rolling your own crypto**: Never implement custom encryption, hashing, or token generation algorithms. Use established libraries and standard algorithms (Argon2id, bcrypt, RS256, AES-256-GCM). Custom crypto has a near-100% failure rate in security review.

- **Storing passwords in plaintext**: Or reversible encryption, or unsalted hashes, or fast hashes (MD5, SHA-1, SHA-256 without iteration). Use Argon2id or bcrypt. This is non-negotiable.

- **JWT in localStorage**: localStorage is accessible to any JavaScript running on the page, including XSS payloads. Store tokens in HttpOnly Secure SameSite cookies. If you must store tokens client-side for SPAs, use in-memory storage and silent refresh via cookie.

- **Long-lived JWT without revocation**: JWTs are self-contained and cannot be revoked without a revocation check. Either use short-lived access tokens with refresh token rotation, or use opaque tokens validated by a central service. Never issue JWTs with long lifetimes (days/weeks) without a revocation mechanism.

- **Using JWT as session storage**: Stuffing user profile data, permissions, and session state into a JWT creates a token that grows with every claim and becomes stale immediately (permissions changed but token still says old permissions). Use JWTs for identity assertions (short-lived), not as a session mechanism.

- **Same-site CSRF protection only**: `SameSite=Lax` protects against cross-site POST but not same-site attacks or subdomain takeover. Use CSRF tokens as a complementary defense, especially for state-changing operations.

- **Hardcoded credentials or secrets in source code**: API keys, database passwords, OAuth client secrets must come from environment variables or a secret manager. Never commit them to version control.

- **Ignoring token expiration**: Not validating `exp` claims, not checking refresh token expiry, or allowing indefinite session lifetime. Every authentication session must have a bounded lifetime with re-authentication required.

- **Over-privileged service accounts**: Service accounts with admin or wildcard permissions because "it's internal." Service accounts should follow least privilege like any other identity. A compromised over-privileged service account is a direct path to full system compromise.
