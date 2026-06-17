---
name: python-patterns
description: Python idiomatic patterns covering decorators, context managers, generators, dataclasses, and protocol-based polymorphism.
domain: framework
subdomain: python
origin: agentix
tags: [python, pythonic, decorators, context-managers, generators, dataclasses, protocols]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# Python Idiomatic Patterns

## When to Activate

Activate this skill when writing Python that should be idiomatic, maintainable, and type-safe. Specifically when:

- Creating reusable decorators for cross-cutting concerns
- Managing resources with context managers
- Processing streams or large datasets with generators
- Defining structured data with dataclasses or named tuples
- Using protocols for structural subtyping
- Refactoring non-Pythonic code (Java-style classes, etc.)

## Workflow

1. **Identify the pattern need** — Determine if the problem involves resource management, cross-cutting logic, lazy evaluation, or data structure definition.
2. **Select the idiom** — Use the decision matrix to choose the right Python feature.
3. **Implement with typing** — Add type annotations; prefer `from __future__ import annotations` for forward references.
4. **Verify** — Run `mypy` or `pyright`; test with `pytest`; confirm idiomatic output.

## Decision Matrix

### Python Feature → Use Case

| Feature                | Use Case                                          | When to Prefer Over Alternative              |
|-----------------------|---------------------------------------------------|----------------------------------------------|
| Decorator              | Cross-cutting logic (logging, auth, retry, caching) | Over repeating logic in every function       |
| Context manager        | Resource lifecycle (files, locks, DB, connections)  | Over try/finally boilerplate                 |
| Generator              | Lazy iteration, streaming, pipeline processing     | Over building full lists in memory           |
| Dataclass              | Structured data with equality, repr, hashing       | Over manual `__init__`, `__eq__`, `__repr__` |
| Protocol               | Structural subtyping (duck typing with type safety) | Over ABC when implicit interface is fine     |
| `yield from`           | Delegating to sub-generators                       | Over manual iteration in generator           |
| `@property`            | Computed attributes with access control             | Over explicit getter/setter methods          |
| `__slots__`            | Memory-constrained instances                        | Over default `__dict__` for millions of objs |

## Examples

### Decorators

```python
# src/decorators/retry.py
import functools
import logging
import time
from typing import Callable, TypeVar

T = TypeVar("T")
logger = logging.getLogger(__name__)


def retry(
    max_attempts: int = 3,
    delay: float = 1.0,
    backoff: float = 2.0,
    exceptions: tuple[type[Exception], ...] = (Exception,),
) -> Callable[[Callable[..., T]], Callable[..., T]]:
    def decorator(fn: Callable[..., T]) -> Callable[..., T]:
        @functools.wraps(fn)
        def wrapper(*args: object, **kwargs: object) -> T:
            current_delay = delay
            for attempt in range(1, max_attempts + 1):
                try:
                    return fn(*args, **kwargs)
                except exceptions as exc:
                    if attempt == max_attempts:
                        raise
                    logger.warning(
                        "Attempt %d/%d failed: %s. Retrying in %.1fs",
                        attempt, max_attempts, exc, current_delay,
                    )
                    time.sleep(current_delay)
                    current_delay *= backoff
            raise RuntimeError("Unreachable")
        return wrapper
    return decorator


@retry(max_attempts=3, delay=0.5, exceptions=(ConnectionError, TimeoutError))
def fetch_data(url: str) -> dict:
    ...
```

### Context Managers

```python
# src/context/timer.py
import time
from contextlib import contextmanager
from typing import Generator

@contextmanager
def timer(label: str) -> Generator[None, None, None]:
    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed = time.perf_counter() - start
        print(f"[{label}] {elapsed:.3f}s")


# Class-based context manager for resource pools
class ConnectionPool:
    def __init__(self, max_size: int = 5) -> None:
        self._max_size = max_size
        self._pool: list[Connection] = []
        self._in_use: set[Connection] = set()

    def __enter__(self) -> "ConnectionPool":
        return self

    def __exit__(self, *exc: object) -> None:
        while self._in_use:
            conn = self._in_use.pop()
            conn.close()
        for conn in self._pool:
            conn.close()

    @contextmanager
    def acquire(self) -> Generator[Connection, None, None]:
        conn = self._pool.pop() if self._pool else self._create()
        self._in_use.add(conn)
        try:
            yield conn
        finally:
            self._in_use.discard(conn)
            if len(self._pool) < self._max_size:
                self._pool.append(conn)
            else:
                conn.close()

    def _create(self) -> Connection:
        ...
```

### Generators

```python
# src/generators/processing.py
from typing import Generator, Iterator

def read_lines(path: str) -> Iterator[str]:
    with open(path) as f:
        yield from f


def parse_csv(lines: Iterator[str]) -> Iterator[dict[str, str]]:
    header = None
    for line in lines:
        fields = line.strip().split(",")
        if header is None:
            header = fields
            continue
        yield dict(zip(header, fields))


def filter_active(records: Iterator[dict[str, str]]) -> Iterator[dict[str, str]]:
    for record in records:
        if record.get("active") == "true":
            yield record


# Pipeline: lazy, constant memory
pipeline = filter_active(parse_csv(read_lines("data.csv")))
for record in pipeline:
    process(record)
```

### Dataclasses

```python
# src/models/order.py
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional


class OrderStatus(Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    SHIPPED = "shipped"
    DELIVERED = "delivered"


@dataclass(frozen=True, slots=True)
class Address:
    street: str
    city: str
    zip_code: str
    country: str = "US"


@dataclass
class Order:
    id: int
    customer_email: str
    items: list[str] = field(default_factory=list)
    status: OrderStatus = OrderStatus.PENDING
    shipping_address: Optional[Address] = None
    created_at: datetime = field(default_factory=datetime.utcnow)

    @property
    def is_shippable(self) -> bool:
        return self.status in (OrderStatus.CONFIRMED, OrderStatus.SHIPPED)

    def add_item(self, item: str) -> None:
        self.items.append(item)
        self.status = OrderStatus.PENDING
```

### Protocol-Based Polymorphism

```python
# src/protocols.py
from typing import Protocol, runtime_checkable


@runtime_checkable
class Serializable(Protocol):
    def to_dict(self) -> dict[str, object]: ...


@runtime_checkable
class Repository(Protocol):
    def get_by_id(self, id: int) -> object: ...
    def list_all(self) -> list[object]: ...
    def save(self, entity: object) -> None: ...


class InMemoryRepository:
    def __init__(self) -> None:
        self._store: dict[int, object] = {}

    def get_by_id(self, id: int) -> object:
        return self._store[id]

    def list_all(self) -> list[object]:
        return list(self._store.values())

    def save(self, entity: object) -> None:
        if hasattr(entity, "id"):
            self._store[entity.id] = entity  # type: ignore[attr-defined]


def process_with_repo(repo: Repository) -> None:
    items = repo.list_all()
    ...


# Works with any object that satisfies the protocol
process_with_repo(InMemoryRepository())
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                        | Correct Approach                                         |
|--------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| Java-style classes with explicit getters/setters | Un-Pythonic; verbose; no benefit over attributes | Use `@property` for computed access; plain attributes otherwise |
| Mutable default arguments (`def f(x=[])`)  | Shared across calls; causes subtle bugs                | Use `None` default; initialize inside function           |
| Ignoring `typing` module                   | No type checking; harder to refactor; more bugs        | Add annotations; run mypy/pyright                        |
| Building full lists when generators suffice | Memory waste; slower start; unnecessary allocation     | Use generators / `yield` for lazy evaluation             |
| Manual `__init__`, `__eq__`, `__repr__`    | Boilerplate; error-prone; inconsistent                  | Use `@dataclass` for structured data                     |
| ABC when structural typing is sufficient   | Forces inheritance; couples implementations             | Use `Protocol` for duck-typed interfaces                 |
| Bare `except:` or `except Exception:`      | Swallows bugs; makes debugging impossible               | Catch specific exceptions; let others propagate          |
