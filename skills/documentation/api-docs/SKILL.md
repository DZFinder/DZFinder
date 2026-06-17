---
name: API Documentation
description: Generate and maintain API documentation, OpenAPI specs, and developer guides
domain: documentation
subdomain: api-reference
tags: [api-docs, openapi, swagger, documentation, developer-guide, api-spec]
version: 1.0.0
---

# API Documentation

Create comprehensive API documentation using OpenAPI/Swagger and automated tools.

## OpenAPI Specification

```yaml
openapi: 3.0.0
info:
  title: AgentiX API
  version: 1.0.0
paths:
  /api/chat:
    post:
      summary: Send a chat message
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                message:
                  type: string
                  description: User message
      responses:
        '200':
          description: Successful response
          content:
            application/json:
              schema:
                type: object
                properties:
                  reply:
                    type: string
```

## Documentation Sections

### Overview
- Introduction
- Authentication
- Base URL
- Rate limits

### Endpoints
- HTTP method and path
- Parameters
- Request body
- Response format
- Error codes
- Examples

### Authentication
- API key usage
- OAuth flow
- Token refresh

### Error Handling
```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Missing required field: userId"
  }
}
```

## Tools
- Swagger UI
- Redoc
- Postman
- Stoplight

## Best Practices
- Keep docs in sync with code
- Provide examples for each endpoint
- Document error cases
- Include rate limits
- Show authentication flow
- Version your API
