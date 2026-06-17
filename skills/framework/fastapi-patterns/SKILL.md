---
name: fastapi-patterns
description: FastAPI Python patterns covering dependency injection, Pydantic models, async handlers, background tasks, and middleware.
domain: framework
subdomain: fastapi
origin: agentix
tags: [fastapi, dependency-injection, pydantic, async-api, background-tasks, middleware]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# FastAPI Python Patterns

## When to Activate

Activate this skill when building or maintaining a FastAPI application. Specifically when:

- Designing dependency injection chains
- Defining Pydantic request/response models
- Writing async route handlers
- Implementing background tasks
- Adding middleware for cross-cutting concerns
- Generating OpenAPI documentation from models
- Structuring a FastAPI project for scale

## Workflow

1. **Define models** — Create Pydantic models for request bodies, responses, and internal schemas.
2. **Build dependencies** — Extract shared logic (auth, DB sessions, pagination) into dependency functions.
3. **Implement handlers** — Write async endpoint functions that receive injected dependencies.
4. **Add background tasks** — Offload non-critical work (emails, logging, analytics) to `BackgroundTasks`.
5. **Layer middleware** — Add CORS, timing, request ID, and error handling middleware.
6. **Verify** — Check OpenAPI schema output, run tests, confirm async correctness.

## Decision Matrix

### Endpoint Type → Pattern

| Endpoint Type         | Pattern                                                    |
|----------------------|------------------------------------------------------------|
| List / collection     | `Depends(pagination)` → query with offset/limit            |
| Detail / single item  | `Depends(get_by_id)` → return or 404                       |
| Create                | Validate with Pydantic → `Depends(get_db)` → insert        |
| Update (partial)      | Pydantic model with optional fields → patch logic          |
| Delete                | `Depends(get_by_id)` → delete → 204                       |
| Search / filter       | `Depends(filter_params)` → dynamic query building          |
| File upload           | `UploadFile` → stream to storage                           |
| Long-running task     | Return 202 + `BackgroundTasks` or delegate to task queue   |

### Dependency Scope

| Dependency Type       | Scope          | Implementation                              |
|----------------------|----------------|---------------------------------------------|
| DB session            | Request        | `yield` generator dependency                |
| Current user          | Request        | Token decode → user lookup                  |
| Configuration         | Application    | `@lru_cache` + settings object              |
| Pagination params     | Request        | `Depends(PaginationParams)`                 |
| Permission check      | Request        | Composite: user + resource → allow/deny     |

## Examples

### Pydantic Models

```python
# src/schemas/user.py
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8)


class UserUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=200)
    email: EmailStr | None = None


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    size: int
```

### Dependency Injection

```python
# src/dependencies.py
from typing import Annotated, Generator
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from src.database import SessionLocal
from src.models import User
from src.services.auth import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    payload = decode_token(token)
    if payload is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
    user = db.query(User).filter(User.id == payload["sub"]).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
    return user


def get_pagination_params(offset: int = 0, limit: int = 50) -> dict:
    return {"offset": max(0, offset), "limit": min(100, max(1, limit))}


DbDep = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
Pagination = Annotated[dict, Depends(get_pagination_params)]
```

### Async Handlers

```python
# src/routers/users.py
from fastapi import APIRouter, HTTPException, status

from src.dependencies import DbDep, CurrentUser, Pagination
from src.schemas.user import UserCreate, UserUpdate, UserResponse, UserListResponse
from src.services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=UserListResponse)
async def list_users(db: DbDep, pagination: Pagination, _: CurrentUser):
    users, total = await user_service.list_users(db, **pagination)
    return UserListResponse(
        items=users,
        total=total,
        page=pagination["offset"] // pagination["limit"],
        size=pagination["limit"],
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: DbDep, _: CurrentUser):
    user = await user_service.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return user


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(data: UserCreate, db: DbDep):
    return await user_service.create(db, data)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(user_id: int, data: UserUpdate, db: DbDep, current: CurrentUser):
    if current.id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)
    return await user_service.update(db, user_id, data)
```

### Background Tasks

```python
# src/routers/reports.py
from fastapi import APIRouter, BackgroundTasks
from src.dependencies import CurrentUser
from src.services import report_service, email_service

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("/generate", status_code=status.HTTP_202_ACCEPTED)
async def generate_report(
    background_tasks: BackgroundTasks,
    current_user: CurrentUser,
):
    background_tasks.add_task(
        report_service.generate_and_store,
        user_id=current_user.id,
    )
    background_tasks.add_task(
        email_service.notify_report_ready,
        email=current_user.email,
    )
    return {"message": "Report generation started"}
```

### Middleware

```python
# src/middleware.py
import time
import uuid
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response


class RequestIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        response: Response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


class TimingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response: Response = await call_next(request)
        elapsed = time.perf_counter() - start
        response.headers["X-Response-Time"] = f"{elapsed:.3f}s"
        return response
```

## Anti-Patterns

| Anti-Pattern                                   | Why It's Harmful                                        | Correct Approach                                         |
|-----------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| Sync calls in async endpoints                  | Blocks the event loop; kills concurrency                | Use async DB drivers / `run_in_executor` for sync code   |
| No response models                             | Undocumented API; unpredictable response shapes          | Always set `response_model` on endpoints                 |
| Business logic in route handlers               | Hard to test; coupled to HTTP layer                     | Extract into service layer; inject via dependencies      |
| Using `dict` instead of Pydantic models        | No validation, no docs, no type safety                  | Define explicit Pydantic schemas for all I/O             |
| Catching exceptions without proper HTTP status  | Returns 200 with error body; confuses clients            | Raise `HTTPException` with correct status code           |
| Global DB session (not per-request)            | Shared state across requests; connection leaks           | Use `yield` dependency for request-scoped sessions       |
| Missing `from_attributes` on response models   | Cannot serialize ORM objects directly                    | Set `model_config = {"from_attributes": True}`           |
