---
paths:
  - "**/*_test.go"
---

Extends: common/testing.md

# Go Testing Rules

## go test with -race Flag

All tests MUST be run with the `-race` flag. The race detector SHALL be enabled in every test invocation, both locally and in CI.

```bash
# WRONG
go test ./...

# CORRECT
go test -race ./...
```

## Table-Driven Tests for All Non-Trivial Cases

All non-trivial test cases MUST use the table-driven pattern. Duplicating test logic across multiple test functions is PROHIBITED.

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
			got := add(tt.a, tt.b)
			if got != tt.expected {
				t.Errorf("add(%d, %d) = %d, want %d", tt.a, tt.b, got, tt.expected)
			}
		})
	}
}
```

## Subtests with t.Run

Logical groupings within a test MUST use `t.Run` for subtests. This provides better output, isolation, and filtering.

```go
// WRONG
func TestParser(t *testing.T) {
	t.Log("testing integers")
	result, err := parse("42")
	if err != nil {
		t.Fatal(err)
	}
	if result != 42 {
		t.Errorf("got %d, want 42", result)
	}

	t.Log("testing strings")
	result2, err := parse(`"hello"`)
	if err != nil {
		t.Fatal(err)
	}
	if result2 != "hello" {
		t.Errorf("got %q, want %q", result2, "hello")
	}
}

// CORRECT
func TestParser(t *testing.T) {
	t.Parallel()
	t.Run("integer", func(t *testing.T) {
		result, err := parse("42")
		if err != nil {
			t.Fatal(err)
		}
		if result != 42 {
			t.Errorf("got %d, want 42", result)
		}
	})
	t.Run("string", func(t *testing.T) {
		result, err := parse(`"hello"`)
		if err != nil {
			t.Fatal(err)
		}
		if result != "hello" {
			t.Errorf("got %q, want %q", result, "hello")
		}
	})
}
```

## Parallel Tests with t.Parallel

Tests and subtests that are independent MUST use `t.Parallel()` as the first line. This SHALL be done wherever safe to reduce test execution time.

```go
// WRONG
func TestProcessA(t *testing.T) {
	// no t.Parallel — blocks other tests unnecessarily
	result := process("a")
	assert.Equal(t, "A", result)
}

// CORRECT
func TestProcessA(t *testing.T) {
	t.Parallel()
	result := process("a")
	assert.Equal(t, "A", result)
}
```

Note: When using `t.Parallel` in table-driven tests, the loop variable MUST be captured to avoid closure issues.

```go
// WRONG — loop variable captured incorrectly
for _, tt := range tests {
	t.Run(tt.name, func(t *testing.T) {
		t.Parallel()
		if got := add(tt.a, tt.b); got != tt.expected {  // tt may be stale
			t.Errorf("got %d, want %d", got, tt.expected)
		}
	})
}

// CORRECT — capture range variable
for _, tt := range tests {
	tt := tt
	t.Run(tt.name, func(t *testing.T) {
		t.Parallel()
		if got := add(tt.a, tt.b); got != tt.expected {
			t.Errorf("got %d, want %d", got, tt.expected)
		}
	})
}
```

## Error Testing with errors.Is and errors.As

Error assertions MUST use `errors.Is` for exact error matching and `errors.As` for typed error extraction. String comparison on error messages is PROHIBITED.

```go
// WRONG
result, err := parse("invalid")
if err.Error() == "invalid input" {
	// fragile — breaks if message changes
}

// CORRECT
result, err := parse("invalid")
if !errors.Is(err, ErrInvalidInput) {
	t.Errorf("expected ErrInvalidInput, got %v", err)
}

// CORRECT — typed error extraction
var syntaxErr *SyntaxError
if !errors.As(err, &syntaxErr) {
	t.Errorf("expected *SyntaxError, got %T", err)
}
```

## testify for Assertions Only

The `testify` package MAY be used for assertions only. Use of `testify/mock` for mocking is PROHIBITED — interfaces and hand-written fakes SHALL be used instead.

```go
// WRONG — using testify mock
type MockRepo struct {
	testify.Mock
}

func (m *MockRepo) Get(ctx context.Context, id string) (User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(User), args.Error(1)
}

// CORRECT — hand-written fake
type FakeRepo struct {
	users map[string]User
	err   error
}

func (f *FakeRepo) Get(_ context.Context, id string) (User, error) {
	if f.err != nil {
		return User{}, f.err
	}
	return f.users[id], nil
}

// CORRECT — using testify assert
func TestGetUser(t *testing.T) {
	t.Parallel()
	repo := &FakeRepo{users: map[string]User{"1": {ID: "1", Name: "Ada"}}}
	user, err := repo.Get(context.Background(), "1")
	assert.NoError(t, err)
	assert.Equal(t, "Ada", user.Name)
}
```

## Build Tags for Integration Tests

Integration tests that require external services (databases, APIs) MUST use build tags to separate them from unit tests. The tag `integration` SHALL be used.

```go
// WRONG — integration test runs with unit tests
func TestDatabaseConnection(t *testing.T) {
	db, err := sql.Open("postgres", os.Getenv("DATABASE_URL"))
	// requires running database — fails in isolated CI
}

// CORRECT
//go:build integration

package storage

import "testing"

func TestDatabaseConnection(t *testing.T) {
	t.Parallel()
	db, err := sql.Open("postgres", mustEnv("DATABASE_URL"))
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	defer db.Close()
}
```

```bash
# Run unit tests only
go test -race ./...

# Run integration tests
go test -race -tags=integration ./...
```

## Benchmark Tests with BenchmarkXxx

Performance-critical code MUST include benchmark tests following the `BenchmarkXxx` naming convention. Benchmarks SHALL use `b.N` for iteration.

```go
// WRONG — no benchmarks for performance-critical code

// CORRECT
func BenchmarkParse(b *testing.B) {
	input := `{"name":"Ada","age":30}`
	for i := 0; i < b.N; i++ {
		_, err := parse(input)
		if err != nil {
			b.Fatal(err)
		}
	}
}
```

```bash
go test -bench=. -benchmem ./...
```
