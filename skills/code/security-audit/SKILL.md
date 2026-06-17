---
name: Security Audit
description: Code security analysis, vulnerability detection, and secure coding practices
domain: code
subdomain: security
tags: [security-audit, vulnerability-detection, secure-coding, owasp, threat-analysis]
version: 1.0.0
---

# Security Audit

Identify and fix security vulnerabilities in code, dependencies, and infrastructure.

## Audit Checklist

### Input Validation
- Sanitize user input
- Validate data types
- Check boundaries
- Prevent injection attacks

### Authentication & Authorization
- Secure credential storage
- Token management
- Role-based access control
- Session handling

### Data Protection
- Encrypt sensitive data
- Secure data transmission (HTTPS)
- Proper key management
- Data sanitization

### Dependency Security
- Audit npm/pip packages
- Check for known vulnerabilities
- Keep dependencies updated
- Use security scanning tools

### Code Patterns
- Avoid hardcoded secrets
- Use parameterized queries
- Implement rate limiting
- Add security headers
- Validate file uploads

## Tools
- npm audit / pip-audit
- Snyk / Dependabot
- ESLint security plugins
- OWASP ZAP
- SonarQube
