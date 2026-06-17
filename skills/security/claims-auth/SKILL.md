---
name: Claims-Based Authentication
description: JWT tokens, OAuth, RBAC, and claims-based authorization
domain: security
subdomain: authentication
tags: [claims-auth, jwt, oauth, rbac, authentication, authorization]
version: 1.0.0
---

# Claims-Based Authentication

Implement secure authentication and authorization using JWTs and claims.

## JWT Structure

```
Header.Payload.Signature
```

### Header
```json
{
  "alg": "HS256",
  "typ": "JWT"
}
```

### Payload (Claims)
```json
{
  "sub": "user123",
  "name": "John Doe",
  "email": "john@example.com",
  "roles": ["admin", "user"],
  "exp": 1735689600
}
```

### Signature
```
HMACSHA256(
  base64UrlEncode(header) + "." + base64UrlEncode(payload),
  secret
)
```

## Implementation

### Issue Token
```typescript
import jwt from 'jsonwebtoken';

const token = jwt.sign({
  sub: user.id,
  email: user.email,
  roles: user.roles
}, process.env.JWT_SECRET, {
  expiresIn: '1h'
});
```

### Verify Token
```typescript
const verified = jwt.verify(token, process.env.JWT_SECRET);
if (verified.roles.includes('admin')) {
  // Grant access
}
```

### Middleware
```typescript
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ error: 'Unauthorized' });
  }
}
```

## RBAC (Role-Based Access Control)

```typescript
function requireRole(role: string) {
  return (req, res, next) => {
    if (!req.user.roles.includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

app.get('/admin', authMiddleware, requireRole('admin'), handler);
```

## Best Practices
- Use HTTPS only
- Short token expiration
- Refresh token rotation
- Store secrets securely
- Validate all claims
- Implement rate limiting
