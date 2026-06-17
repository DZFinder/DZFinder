---
paths:
  - "**/*.py"
---

Extends: common/coding-style.md

# Python Coding Standards

## PEP 8 Compliance

Code MUST conform to PEP 8. Projects SHALL use `black` for auto-formatting and `ruff` for linting. No style debates are permitted — the formatter is the authority.

```python
# WRONG
x=1+2
def foo( a,b ):
    return a+b

# CORRECT
x = 1 + 2


def foo(a: int, b: int) -> int:
    return a + b
```

## Type Annotations

ALL functions and methods MUST include type annotations. Code SHALL use Python 3.10+ union syntax (`X | Y`) instead of `Union[X, Y]`.

```python
# WRONG
from typing import Union, Optional

def get_user(id):
    ...

def parse(value: Union[str, int]) -> Optional[dict]:
    ...

# CORRECT
def get_user(id: int) -> User:
    ...


def parse(value: str | int) -> dict | None:
    ...
```

## Immutable Data with Frozen Dataclasses

Dataclasses used for holding state MUST be created with `frozen=True` unless mutation is explicitly required.

```python
# WRONG
from dataclasses import dataclass


@dataclass
class Config:
    host: str
    port: int


cfg = Config("localhost", 8080)
cfg.port = 9090  # accidental mutation

# CORRECT
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    host: str
    port: int
```

## Lightweight Records with NamedTuple

For lightweight immutable records without methods, code SHALL use `NamedTuple` instead of plain tuples or dicts.

```python
# WRONG
point = (3, 4)  # what is 3? what is 4?
x, y = point

# CORRECT
from typing import NamedTuple


class Point(NamedTuple):
    x: float
    y: float


point = Point(3, 4)
```

## Dataclasses over Dicts

Code MUST prefer dataclasses over plain dicts for structured data. Dicts SHALL only be used for truly dynamic key-value data.

```python
# WRONG
user = {"name": "Ada", "age": 30, "email": "ada@example.com"}


def greet(user: dict) -> str:
    return f"Hello {user['name']}"  # no autocomplete, no validation


# CORRECT
from dataclasses import dataclass


@dataclass(frozen=True)
class User:
    name: str
    age: int
    email: str


def greet(user: User) -> str:
    return f"Hello {user.name}"
```

## pathlib.Path over os.path

Code MUST use `pathlib.Path` instead of `os.path` for all file path operations.

```python
# WRONG
import os

path = os.path.join("data", "input.csv")
base = os.path.dirname(path)
name = os.path.splitext(os.path.basename(path))[0]

# CORRECT
from pathlib import Path

path = Path("data") / "input.csv"
base = path.parent
name = path.stem
```

## F-strings

Code MUST use f-strings for string interpolation. Use of `.format()` or `%` formatting is prohibited unless required for lazy evaluation in logging.

```python
# WRONG
msg = "Hello %s, you have %d items" % (name, count)
msg = "Hello {}, you have {} items".format(name, count)

# CORRECT
msg = f"Hello {name}, you have {count} items"
```

## Resource Management with `with`

ALL resource management (files, connections, locks) MUST use `with` statements. Resources SHALL NOT be manually opened and closed.

```python
# WRONG
f = open("data.csv")
content = f.read()
f.close()

# CORRECT
with open("data.csv") as f:
    content = f.read()
```

## No Bare except

Bare `except:` clauses are PROHIBITED. All exception handlers MUST specify the exception type.

```python
# WRONG
try:
    result = parse(data)
except:
    pass

# CORRECT
try:
    result = parse(data)
except (ValueError, KeyError) as exc:
    logger.warning("Parse failed: %s", exc)
```

## Logging over print

Production code MUST use the `logging` module. `print()` is PROHIBITED in production code and SHALL only be used in scripts or REPL sessions.

```python
# WRONG
print(f"Processing {item_id}")
print(f"Error: {err}")

# CORRECT
import logging

logger = logging.getLogger(__name__)

logger.info("Processing %s", item_id)
logger.error("Error: %s", err)
```
