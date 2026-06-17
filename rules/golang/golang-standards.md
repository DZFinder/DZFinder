---
paths:
  - "**/*.go"
---

Extends: common/coding-style.md

# Go Coding Standards

## gofmt and goimports are MANDATORY

All Go code MUST be formatted with `gofmt` and `goimports`. No style debates are permitted — the tooling is the authority. Unformatted code SHALL NOT be merged.

```go
// WRONG
func foo( x int,y int )int{
return x+y
}

// CORRECT
func foo(x, y int) int {
	return x + y
}
```

## Accept Interfaces, Return Structs

Public functions MUST accept interfaces as parameters and SHALL return concrete structs. This enables testability at the call site without forcing abstractions on producers.

```go
// WRONG
func NewService(repo *PostgresRepo) *Service {
	return &Service{repo: repo}
}

// CORRECT
func NewService(repo Repository) *Service {
	return &Service{repo: repo}
}
```

## Keep Interfaces Small

Interfaces MUST contain no more than 1–3 methods. Large interfaces SHALL be split into smaller, composable ones. The standard library follows this pattern (`io.Reader`, `io.Writer`, `fmt.Stringer`).

```go
// WRONG
type UserManager interface {
	Create(ctx context.Context, user User) error
	Get(ctx context.Context, id string) (User, error)
	Update(ctx context.Context, user User) error
	Delete(ctx context.Context, id string) error
	List(ctx context.Context, filter Filter) ([]User, error)
	Count(ctx context.Context, filter Filter) (int, error)
}

// CORRECT
type UserCreator interface {
	Create(ctx context.Context, user User) error
}

type UserReader interface {
	Get(ctx context.Context, id string) (User, error)
}

type UserDeleter interface {
	Delete(ctx context.Context, id string) error
}
```

## Define Interfaces at the Consumer

Interfaces MUST be defined in the package that consumes them, not in the package that implements them. This keeps producer packages free of consumer-specific abstractions.

```go
// WRONG — in storage/postgres.go
type UserStore interface {
	GetUser(ctx context.Context, id string) (User, error)
}

// CORRECT — in service/user.go
type UserFetcher interface {
	GetUser(ctx context.Context, id string) (User, error)
}
```

## Error Wrapping

Errors MUST be wrapped with context using `fmt.Errorf` and the `%w` verb. This preserves the error chain for `errors.Is` and `errors.As`.

```go
// WRONG
func (s *Service) GetUser(ctx context.Context, id string) (User, error) {
	user, err := s.repo.Get(ctx, id)
	if err != nil {
		return User{}, err
	}
	return user, nil
}

// CORRECT
func (s *Service) GetUser(ctx context.Context, id string) (User, error) {
	user, err := s.repo.Get(ctx, id)
	if err != nil {
		return User{}, fmt.Errorf("get user %q: %w", id, err)
	}
	return user, nil
}
```

## Always Check Errors

Errors MUST ALWAYS be checked. Discarding errors with `_` is PROHIBITED unless explicitly documented as safe.

```go
// WRONG
result, _ := strconv.Atoi(input)
file, _ := os.Open("config.yaml")

// CORRECT
result, err := strconv.Atoi(input)
if err != nil {
	return fmt.Errorf("parse input: %w", err)
}

file, err := os.Open("config.yaml")
if err != nil {
	return fmt.Errorf("open config: %w", err)
}
```

## context.Context as First Parameter

All public functions that perform I/O or may block MUST accept `context.Context` as their first parameter. Context SHALL NOT be stored in structs.

```go
// WRONG
func (s *Service) FetchData(id string) ([]byte, error) {
	resp, err := s.client.Get(s.baseURL + "/" + id)
	// no cancellation, no timeout
}

type Service struct {
	ctx context.Context // WRONG: context in struct
}

// CORRECT
func (s *Service) FetchData(ctx context.Context, id string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.baseURL+"/"+id, nil)
	if err != nil {
		return nil, fmt.Errorf("create request: %w", err)
	}
	resp, err := s.client.Do(req)
	// ...
}
```

## Prefer Composition over Inheritance

Code MUST use struct embedding for composition. Inheritance-like hierarchies are PROHIBITED — Go has no inheritance; use embedding and interfaces instead.

```go
// WRONG — deep hierarchy with promotion
type BaseEntity struct {
	ID        string
	CreatedAt time.Time
}

type NamedEntity struct {
	BaseEntity
	Name string
}

type User struct {
	NamedEntity
	Email string
}

// CORRECT — flat composition via embedding
type User struct {
	ID        string
	CreatedAt time.Time
	Name      string
	Email     string
}

// or embed only when methods are reused
type User struct {
	Auditable // provides CreatedAt, UpdatedAt, audit methods
	Name      string
	Email     string
}
```

## Table-Driven Tests

All non-trivial tests MUST use table-driven test patterns. Duplicating test logic across multiple functions is PROHIBITED.

```go
// WRONG
func TestAddPositive(t *testing.T) {
	if add(1, 2) != 3 {
		t.Error("expected 3")
	}
}

func TestAddNegative(t *testing.T) {
	if add(-1, -2) != -3 {
		t.Error("expected -3")
	}
}

// CORRECT
func TestAdd(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name     string
		a, b     int
		expected int
	}{
		{"positive", 1, 2, 3},
		{"negative", -1, -2, -3},
		{"zero", 0, 0, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := add(tt.a, tt.b); got != tt.expected {
				t.Errorf("add(%d, %d) = %d, want %d", tt.a, tt.b, got, tt.expected)
			}
		})
	}
}
```

## Package Naming

Package names MUST be lowercase, single words, and MUST NOT contain underscores or mixed case. Package names SHALL NOT repeat the project name.

```go
// WRONG
package user_service
package UserService
package myappUtils

// CORRECT
package user
package utils
package handler
```
