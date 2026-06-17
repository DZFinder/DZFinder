---
name: error-handling
description: Robust error handling patterns for building resilient systems using Result types, error boundaries, retry logic, circuit breakers, and graceful degradation.
domain: code
subdomain: resilience
origin: agentix
tags: [error-handling, result-type, circuit-breaker, retry-logic, graceful-degradation, error-boundary]
tools:
  - file_read
  - file_write
  - file_search
  - terminal
---

# Robust Error Handling Patterns

## When to Activate

Activate this skill when the task involves designing error handling for a module, wrapping unreliable operations, creating fault-tolerant systems, or the user mentions exceptions, try-catch, error boundaries, retry logic, circuit breakers, or failure modes. Also activate when reviewing code that swallows errors or has inconsistent error strategies.

Do NOT activate for happy-path-only feature work where error handling is not in scope, or for simple scripts where failure is acceptable.

## Workflow

### Step 1: Classify Error Types

1. **Transient**: Network timeout, rate limit, temporary resource unavailability — retryable.
2. **Persistent**: Invalid input, permission denied, not found — not retryable without change.
3. **Catastrophic**: Out of memory, disk full, corruption — fail fast, escalate.
4. **Unknown**: Unanticipated errors — isolate, log, and surface.

### Step 2: Select Strategy per Error Type

Use the Decision Matrix below to map each error type to its handling strategy.

### Step 3: Implement the Strategy

Follow the pattern-specific implementation steps for each selected strategy.

### Step 4: Propagate or Contain

1. **Propagate** errors that callers can act on meaningfully.
2. **Contain** errors that are implementation details; wrap or translate them.
3. Never silently swallow errors — at minimum, log them.

### Step 5: Test Error Paths

1. Write tests for every error path, not just the happy path.
2. Simulate failures: mock network errors, force timeouts, inject invalid data.
3. Verify that retry logic respects backoff and limits.
4. Verify that circuit breakers transition through all states.

## Patterns

### Result Type Pattern

**When:** You want explicit error handling without exceptions; the caller must acknowledge and handle failure.

**Implementation:**
```python
class Result:
    def __init__(self, value=None, error=None):
        self.value = value
        self.error = error

    @property
    def is_ok(self):
        return self.error is None

    @property
    def is_err(self):
        return self.error is not None

    @staticmethod
    def ok(value):
        return Result(value=value)

    @staticmethod
    def err(error):
        return Result(error=error)

def divide(a, b):
    if b == 0:
        return Result.err("Division by zero")
    return Result.ok(a / b)

result = divide(10, 0)
if result.is_ok:
    process(result.value)
else:
    handle_error(result.error)
```

**Rules:**
- Callers MUST check `is_ok` / `is_err` before accessing `value` or `error`.
- Never throw exceptions for expected business failures — use Result.
- Chain results with `map` and `flat_map` / `bind` to avoid nested checks.

### Error Boundary Pattern

**When:** You need to isolate failure in a subsystem so it does not cascade to the rest of the application.

**Implementation:**
```python
class ErrorBoundary:
    def __init__(self, fallback=None):
        self.fallback = fallback
        self.errors = []

    def execute(self, fn, *args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            self.errors.append(e)
            log_error(e)
            if self.fallback is not None:
                return self.fallback
            return None

boundary = ErrorBoundary(fallback=render_fallback_widget)
output = boundary.execute(render_widget, widget_config)
```

**Rules:**
- Each boundary has a fallback strategy appropriate to its subsystem.
- Boundaries should log errors for observability.
- The fallback should degrade gracefully, not produce incorrect results.

### Retry with Backoff

**When:** Operations may fail transiently and succeed on retry (network calls, external APIs, locks).

**Implementation:**
```python
import time
import random

def retry_with_backoff(fn, max_attempts=3, base_delay=1.0, max_delay=30.0):
    last_error = None
    for attempt in range(1, max_attempts + 1):
        try:
            return fn()
        except Exception as e:
            last_error = e
            if attempt == max_attempts:
                break
            delay = min(base_delay * (2 ** (attempt - 1)), max_delay)
            jitter = delay * random.uniform(0, 0.1)
            time.sleep(delay + jitter)
    raise last_error
```

**Rules:**
- Only retry on transient errors — never retry on validation or auth failures.
- Use exponential backoff with jitter to avoid thundering herd.
- Set a maximum number of attempts and a maximum delay.
- Make retry logic configurable (attempts, base delay, max delay).
- Log each retry attempt with attempt number and error details.

### Circuit Breaker

**When:** A downstream service is failing repeatedly and retrying makes the problem worse.

**Implementation:**
```python
import time

class CircuitBreaker:
    def __init__(self, failure_threshold=5, recovery_timeout=60):
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.failure_count = 0
        self.last_failure_time = None
        self.state = "closed"  # closed | open | half_open

    def execute(self, fn, *args, **kwargs):
        if self.state == "open":
            if time.time() - self.last_failure_time >= self.recovery_timeout:
                self.state = "half_open"
            else:
                raise Exception("Circuit breaker is open")

        try:
            result = fn(*args, **kwargs)
            self._on_success()
            return result
        except Exception as e:
            self._on_failure()
            raise

    def _on_success(self):
        self.failure_count = 0
        self.state = "closed"

    def _on_failure(self):
        self.failure_count += 1
        self.last_failure_time = time.time()
        if self.failure_count >= self.failure_threshold:
            self.state = "open"
```

**State Machine:**
- **Closed**: Normal operation; failures are counted.
- **Open**: All calls fail immediately; no downstream traffic.
- **Half-Open**: One probe call is allowed; success closes the circuit, failure re-opens it.

**Rules:**
- Configure `failure_threshold` based on the service's typical call rate.
- Set `recovery_timeout` based on typical service recovery time.
- Expose circuit state for monitoring and alerting.
- Use separate circuit breakers per downstream dependency.

### Graceful Degradation

**When:** A non-critical feature fails and the system should continue with reduced functionality.

**Implementation:**
```python
class FeatureExecutor:
    def __init__(self):
        self.fallbacks = {}

    def register(self, feature_name, primary_fn, fallback_fn=None):
        self.fallbacks[feature_name] = (primary_fn, fallback_fn)

    def execute(self, feature_name, *args, **kwargs):
        primary_fn, fallback_fn = self.fallbacks[feature_name]
        try:
            return primary_fn(*args, **kwargs)
        except Exception as e:
            log_warning(f"Feature '{feature_name}' degraded: {e}")
            if fallback_fn:
                return fallback_fn(*args, **kwargs)
            return self._default_response(feature_name)

    def _default_response(self, feature_name):
        return {"status": "degraded", "feature": feature_name}
```

**Rules:**
- Classify features as critical vs. non-critical; only degrade non-critical ones.
- Degrading should never produce incorrect data — omit the feature or show a placeholder.
- Surface degradation state to the user (e.g., "Recommendations unavailable").
- Monitor degradation frequency; frequent degradation signals systemic issues.

## Decision Matrix

| Error Type | Strategy | Rationale |
|---|---|---|
| Transient network failure | Retry with Backoff | Failure is temporary; retry with increasing delay |
| Repeated downstream failures | Circuit Breaker | Stop hammering a failing service; let it recover |
| Invalid user input | Result Type | Expected business failure; caller should handle explicitly |
| Permission denied | Result Type | Not retryable; propagate to caller for user action |
| Subsystem failure (non-critical) | Error Boundary + Graceful Degradation | Isolate failure; continue with reduced functionality |
| Subsystem failure (critical) | Error Boundary + Propagate | Isolate but surface to caller; cannot degrade |
| Resource exhaustion | Circuit Breaker + Graceful Degradation | Stop new requests; shed load; recover |
| Timeout | Retry with Backoff (with limit) | May be transient; but cap total wait time |
| Data corruption | Fail Fast | Do not continue with corrupt state; escalate immediately |
| Unknown/unexpected | Error Boundary + Log + Alert | Contain the blast radius; ensure observability |
| Concurrent modification conflict | Retry with Backoff | Conflict may resolve on retry; use short delays |
| Rate limiting (429) | Retry with Backoff (respect Retry-After header) | Server indicates when to retry; honor the hint |

## Examples

### Example 1: Combining Result + Retry for an API client

```python
def fetch_user(user_id):
    def attempt():
        response = http_get(f"/users/{user_id}")
        if response.status == 404:
            return Result.err("User not found")
        if response.status >= 500:
            raise TransientError(f"Server error: {response.status}")
        if not response.ok:
            return Result.err(f"Unexpected status: {response.status}")
        return Result.ok(response.body)

    try:
        return retry_with_backoff(attempt, max_attempts=3, base_delay=0.5)
    except TransientError:
        return Result.err("Service unavailable after retries")
```

### Example 2: Circuit breaker protecting a payment service

```python
payment_breaker = CircuitBreaker(failure_threshold=3, recovery_timeout=30)

def process_payment(order):
    try:
        return payment_breaker.execute(gateway.charge, order.payment_token, order.total)
    except Exception:
        queue_for_retry_later(order)
        notify_user("Payment processing delayed; we will retry shortly")
```

### Example 3: Graceful degradation for recommendations

```python
executor = FeatureExecutor()
executor.register(
    "recommendations",
    primary_fn=recommendation_engine.get,
    fallback_fn=lambda _: get_popular_items()
)

result = executor.execute("recommendations", user_id)
```

## Anti-Patterns

| Anti-Pattern | Why It Fails | Correct Approach |
|---|---|---|
| Swallowing errors (`except: pass`) | Failures go unnoticed; bugs become invisible | At minimum, log the error; ideally propagate or handle it |
| Generic catch-all (`except Exception`) | Catches everything including system errors; masks real problems | Catch specific exception types; let unexpected errors propagate |
| Ignoring error propagation | Callers cannot react to failures they don't know about | Propagate errors that callers can act on; use Result types for explicit handling |
| Retrying without backoff | Overwhelms failing services; thundering herd | Always use exponential backoff with jitter |
| Retrying on non-transient errors | Wastes resources; will never succeed | Only retry on transient errors (timeouts, rate limits, 5xx) |
| Catching and re-throwing without context | Loses the original stack trace; harder to debug | Wrap with context or use exception chaining (`raise NewError from e`) |
| Using exceptions for control flow | Confuses readers; exceptions are for exceptional cases | Use Result types or conditional logic for expected business cases |
| Single circuit breaker for all dependencies | One failing service opens the breaker for everything | One circuit breaker per downstream dependency |
| No timeout on external calls | Calls hang indefinitely; resources are exhausted | Always set explicit timeouts on network calls |
| Logging sensitive data in errors | Leaks passwords, tokens, PII to logs | Scrub sensitive fields before logging |
