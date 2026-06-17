---
paths:
  - "**/*.go"
---

Extends: common/security.md

# Go Security Rules

## Environment Variables with Validation

Configuration and secrets MUST be loaded from environment variables via `os.Getenv`. Code SHALL terminate with a fatal error if any required variable is empty or unset.

```go
// WRONG
dbHost := os.Getenv("DB_HOST")     // silently empty if missing
dbPort := os.Getenv("DB_PORT")

// CORRECT
func mustEnv(key string) string {
	value := os.Getenv(key)
	if value == "" {
		log.Fatalf("required environment variable %s is not set", key)
	}
	return value
}

dbHost := mustEnv("DB_HOST")
```

## Security Scanning with gosec

Projects MUST include `gosec` in the CI pipeline. All `gosec` findings SHALL be resolved or explicitly suppressed with annotations before merge.

```bash
# WRONG — no security scanning in CI

# CORRECT
gosec ./...
```

## HTTP Client and Server Timeouts

All HTTP clients and servers MUST have explicit timeouts configured. Clients or servers with no timeout are PROHIBITED.

```go
// WRONG
client := &http.Client{}  // no timeout — can hang forever

srv := &http.Server{Addr: ":8080"}  // no timeouts

// CORRECT
client := &http.Client{
	Timeout: 10 * time.Second,
}

srv := &http.Server{
	Addr:         ":8080",
	ReadTimeout:  5 * time.Second,
	WriteTimeout: 10 * time.Second,
	IdleTimeout:  120 * time.Second,
}
```

## context.WithTimeout for External Calls

All external calls (HTTP, database, RPC) MUST use `context.WithTimeout` or `context.WithDeadline`. Unbounded external calls are PROHIBITED.

```go
// WRONG
resp, err := client.Get("https://api.example.com/data")

// CORRECT
ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
defer cancel()

req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.example.com/data", nil)
if err != nil {
	return fmt.Errorf("create request: %w", err)
}
resp, err := client.Do(req)
```

## Input Validation at Handler Boundaries

ALL inputs at handler boundaries MUST be validated before processing. Unvalidated request data SHALL NOT be passed to business logic.

```go
// WRONG
func (h *Handler) CreateUser(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name  string
		Email string
		Age   int
	}
	json.NewDecoder(r.Body).Decode(&req)
	h.service.Create(r.Context(), req.Name, req.Email, req.Age)  // no validation
}

// CORRECT
type CreateUserRequest struct {
	Name  string `json:"name" validate:"required,min=1,max=100"`
	Email string `json:"email" validate:"required,email"`
	Age   int    `json:"age" validate:"required,gte=0,lte=150"`
}

func (h *Handler) CreateUser(w http.ResponseWriter, r *http.Request) {
	var req CreateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if err := validate.Struct(req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	h.service.Create(r.Context(), req.Name, req.Email, req.Age)
}
```

## Never Expose Internal Errors to Clients

Internal error details MUST NOT be returned to clients. Handlers SHALL return generic error messages and log the full error server-side.

```go
// WRONG
func (h *Handler) GetUser(w http.ResponseWriter, r *http.Request) {
	user, err := h.service.Get(r.Context(), id)
	if err != nil {
		http.Error(w, fmt.Sprintf("database query failed: %v", err), http.StatusInternalServerError)
		return
	}
}

// CORRECT
func (h *Handler) GetUser(w http.ResponseWriter, r *http.Request) {
	user, err := h.service.Get(r.Context(), id)
	if err != nil {
		slog.Error("get user failed", "id", id, "error", err)
		http.Error(w, "internal server error", http.StatusInternalServerError)
		return
	}
}
```

## crypto/rand for Security-Sensitive Operations

Security-sensitive random values (tokens, nonces, IDs) MUST be generated using `crypto/rand`. The `math/rand` package is PROHIBITED for security purposes.

```go
// WRONG
import "math/rand"

token := make([]byte, 32)
rand.Read(token)  // not cryptographically secure

// CORRECT
import "crypto/rand"

token := make([]byte, 32)
if _, err := rand.Read(token); err != nil {
	return fmt.Errorf("generate token: %w", err)
}
```

## SQL Parameterization

All SQL queries MUST use parameterized placeholders from the `database/sql` package. String concatenation or `fmt.Sprintf` in SQL is PROHIBITED.

```go
// WRONG
query := fmt.Sprintf("SELECT * FROM users WHERE id = '%s'", id)
query := "SELECT * FROM users WHERE name = '" + name + "'"

// CORRECT
row := db.QueryRowContext(ctx, "SELECT * FROM users WHERE id = $1", id)

rows, err := db.QueryContext(ctx, "SELECT * FROM users WHERE name = $1", name)
```
