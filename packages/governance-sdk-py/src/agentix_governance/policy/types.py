from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel


PolicyAction = Literal["allow", "deny", "warn", "escalate"]
PolicyOperator = Literal[
    "equals",
    "not_equals",
    "contains",
    "gt",
    "lt",
    "gte",
    "lte",
    "in",
    "not_in",
    "regex",
    "exists",
]


class PolicyCondition(BaseModel):
    field: str
    operator: PolicyOperator
    value: Any = None
    negate: bool = False


class PolicyRule(BaseModel):
    id: str
    name: str
    description: str = ""
    action: PolicyAction
    conditions: list[PolicyCondition]
    priority: int = 0
    enabled: bool = True


class PolicyDefaults(BaseModel):
    defaultAction: PolicyAction = "deny"
    defaultPriority: int = 0


class PolicyDocument(BaseModel):
    apiVersion: str
    kind: str = "PolicyDocument"
    metadata: dict[str, Any] = {}
    defaults: PolicyDefaults = PolicyDefaults()
    rules: list[PolicyRule] = []
