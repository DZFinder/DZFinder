---
name: api-documentation
description: Generate and maintain API documentation including OpenAPI specs, endpoint references, request/response examples, authentication guides, and versioning docs.
domain: documentation
subdomain: api-reference
origin: agentix
tags: [api-documentation, openapi, swagger, endpoint-reference, authentication-docs, versioning-docs]
tools:
  - file-read
  - file-write
  - file-search
  - web-fetch
---

# API Documentation

## When to Activate

- Generating or updating OpenAPI/Swagger specifications
- Writing endpoint reference documentation
- Creating request/response examples for APIs
- Documenting authentication and authorization flows
- Maintaining API versioning documentation
- Onboarding consumers to a new or changed API

## Workflow

1. **Inventory endpoints** — Scan route definitions, controllers, or handlers to enumerate all available endpoints.
2. **Extract schemas** — Derive request bodies, query parameters, path parameters, and response shapes from type definitions, validation schemas, or code.
3. **Generate OpenAPI spec** — Produce a valid OpenAPI 3.x document with paths, components, and security schemes.
4. **Write endpoint docs** — For each endpoint, document: method, path, description, parameters, request body, response codes, and response schemas.
5. **Add examples** — Provide concrete request/response payloads for happy paths and common error cases.
6. **Document authentication** — Describe auth mechanisms (API keys, OAuth2, JWT, etc.) with flows, scopes, and token lifecycle.
7. **Document versioning** — Explain versioning strategy (URL path, header, query param), current versions, deprecation timeline, and migration guides.
8. **Validate** — Lint the OpenAPI spec, verify examples match schemas, and ensure no endpoints are missing.

## Decision Matrix

| API Type | Documentation Format | Notes |
|---|---|---|
| REST | OpenAPI 3.1 YAML/JSON | Industry standard; rich tooling ecosystem |
| GraphQL | SDL + markdown | Document schema types, queries, mutations, subscriptions |
| gRPC | Proto comments + generated docs | Annotate `.proto` files; generate from descriptors |
| WebSocket | Markdown + message schemas | Document message types, connection lifecycle, events |
| Event-driven / AsyncAPI | AsyncAPI 2.x spec | Cover channels, messages, and payload schemas |
| Internal / private API | Inline code docs + generated reference | Keep close to code; auto-generate from annotations |

## Examples

### OpenAPI Spec Skeleton

```yaml
openapi: "3.1.0"
info:
  title: Service API
  version: "2.0.0"
  description: Core service API for managing resources.
servers:
  - url: https://api.example.com/v2
    description: Production
security:
  - BearerAuth: []
paths:
  /resources:
    get:
      summary: List resources
      operationId: listResources
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            default: 50
      responses:
        "200":
          description: Paginated list of resources
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/ResourceList"
components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
  schemas:
    ResourceList:
      type: object
      properties:
        data:
          type: array
          items:
            $ref: "#/components/schemas/Resource"
```

### Endpoint Documentation Template

```markdown
## POST /resources

Create a new resource.

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name  | string | yes | Resource name |
| type  | string | no  | Resource type (default: "generic") |

### Responses

| Status | Meaning | Body |
|--------|---------|------|
| 201    | Created | Resource |
| 400    | Bad Request | Error |
| 401    | Unauthorized | Error |

### Example

**Request**
```json
{ "name": "my-resource", "type": "custom" }
```

**Response (201)**
```json
{ "id": "res_abc123", "name": "my-resource", "type": "custom", "created_at": "2025-01-15T10:30:00Z" }
```
```

## Anti-Patterns

- **Auto-generated docs without examples** — Specs that list fields but never show a real payload are unreadable. Always include concrete request/response examples.
- **No authentication documentation** — Leaving consumers to guess how to authenticate causes support burden and security issues. Document every auth mechanism and flow.
- **Stale documentation** — Specs that drift from the actual API erode trust. Tie spec generation or validation into CI so drift is caught immediately.
- **Missing error responses** — Only documenting 200-level responses hides failure modes. Document all error codes with example bodies.
- **Orphaned versioning info** — Deprecation notices hidden in changelogs instead of the spec. Mark deprecated endpoints with `deprecated: true` and link migration guides.
