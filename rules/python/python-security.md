---
paths:
  - "**/*.py"
---

Extends: common/security.md

# Python Security Rules

## Environment Variables with Validation

Secrets and configuration MUST be loaded from environment variables via `os.environ`. Code SHALL validate that required variables exist and MUST fail immediately if any are missing.

```python
# WRONG
import os

db_host = os.environ.get("DB_HOST")  # silently None if missing
db_port = os.environ.get("DB_PORT", "5432")  # default masks misconfiguration

# CORRECT
import os


def get_env(key: str) -> str:
    value = os.environ.get(key)
    if value is None:
        raise EnvironmentError(f"Required environment variable {key} is not set")
    return value


db_host = get_env("DB_HOST")
db_port = os.environ.get("DB_PORT", "5432")  # optional with sensible default
```

## No Hardcoded Secrets

Code MUST NEVER contain hardcoded secrets, API keys, passwords, or tokens. Local development SHALL use `.env` files loaded via `python-dotenv`. Production MUST use environment variables or a secrets manager.

```python
# WRONG
API_KEY = "sk-abc123def456"
DB_PASSWORD = "supersecret"
conn = connect(password="supersecret")

# CORRECT
from dotenv import load_dotenv
import os

load_dotenv()
api_key = os.environ["API_KEY"]
db_password = os.environ["DB_PASSWORD"]
```

## Parameterized SQL Queries

All SQL queries MUST use parameterized placeholders. String interpolation or f-strings in SQL are PROHIBITED.

```python
# WRONG
query = f"SELECT * FROM users WHERE id = {user_id}"
query = "SELECT * FROM users WHERE name = '%s'" % name

# CORRECT — SQLAlchemy
result = session.execute(text("SELECT * FROM users WHERE id = :id"), {"id": user_id})

# CORRECT — asyncpg
await conn.fetch("SELECT * FROM users WHERE id = $1", user_id)
```

## Input Validation at API Boundaries

ALL external inputs MUST be validated with Pydantic models at API boundaries. Raw dictionary access from request bodies is PROHIBITED.

```python
# WRONG
from fastapi import FastAPI

app = FastAPI()


@app.post("/users")
def create_user(request):
    name = request["name"]  # no validation
    age = request["age"]  # no type enforcement


# CORRECT
from fastapi import FastAPI
from pydantic import BaseModel, field_validator

app = FastAPI()


class UserCreate(BaseModel):
    name: str
    age: int

    @field_validator("age")
    @classmethod
    def age_must_be_positive(cls, v: int) -> int:
        if v < 0:
            raise ValueError("age must be positive")
        return v


@app.post("/users")
def create_user(user: UserCreate):
    ...
```

## Security Scanning

Projects MUST include `bandit` in the CI pipeline. All `bandit` findings at severity level MEDIUM or above SHALL be resolved before merge.

```bash
# WRONG — no security scanning in CI

# CORRECT
bandit -r src/ -ll -ii
```

## No eval or exec with User Input

`eval()` and `exec()` MUST NEVER be used with user-supplied input. If dynamic dispatch is needed, use a dispatch dictionary or `getattr` with an allowlist.

```python
# WRONG
result = eval(user_expression)
exec(f"process_{action}(data)")

# CORRECT
DISPATCH = {
    "create": process_create,
    "update": process_update,
    "delete": process_delete,
}

handler = DISPATCH.get(action)
if handler is None:
    raise ValueError(f"Unknown action: {action}")
result = handler(data)
```

## Secure Cookies

All cookies MUST be set with `secure=True`, `httponly=True`, and `samesite="Lax"` (or `"Strict"` where appropriate). Cookies without these flags are PROHIBITED.

```python
# WRONG
response.set_cookie("session_id", token)

# CORRECT
response.set_cookie(
    "session_id",
    token,
    secure=True,
    httponly=True,
    samesite="Lax",
)
```

## secrets Module for Tokens

The `secrets` module MUST be used for generating tokens, passwords, and any security-sensitive random values. The `random` module is PROHIBITED for security purposes.

```python
# WRONG
import random

token = "".join(random.choices("abcdef0123456789", k=32))

# CORRECT
import secrets

token = secrets.token_hex(32)
```
