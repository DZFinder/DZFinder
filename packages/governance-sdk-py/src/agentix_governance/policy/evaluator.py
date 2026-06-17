from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import yaml

from .types import PolicyCondition, PolicyDocument, PolicyRule


class PolicyEvaluator:
    def __init__(self, policy: PolicyDocument | None = None) -> None:
        self.policy = policy

    def load_from_yaml(self, path: str) -> PolicyDocument:
        text = Path(path).read_text(encoding="utf-8")
        data = yaml.safe_load(text)
        self.policy = self.load_from_dict(data)
        return self.policy

    def load_from_dict(self, data: dict) -> PolicyDocument:
        self.policy = PolicyDocument.model_validate(data)
        return self.policy

    def evaluate(self, context: dict[str, Any]) -> dict[str, Any]:
        if self.policy is None:
            return {
                "outcome": "deny",
                "matchedRule": None,
                "reason": "No policy loaded",
            }

        enabled_rules = [r for r in self.policy.rules if r.enabled]
        sorted_rules = sorted(enabled_rules, key=lambda r: r.priority, reverse=True)

        for rule in sorted_rules:
            if self.evaluate_conditions(rule.conditions, context):
                return {
                    "outcome": rule.action,
                    "matchedRule": rule.id,
                    "reason": rule.description or rule.name,
                }

        default = self.policy.defaults.defaultAction
        return {
            "outcome": default,
            "matchedRule": None,
            "reason": f"Default action: {default}",
        }

    def evaluate_conditions(
        self, conditions: list[PolicyCondition], context: dict[str, Any]
    ) -> bool:
        return all(self._evaluate_one(c, context) for c in conditions)

    def _resolve_field(self, field: str, context: dict[str, Any]) -> Any:
        parts = field.split(".")
        current: Any = context
        for part in parts:
            if isinstance(current, dict):
                current = current.get(part)
            else:
                return None
        return current

    def _evaluate_one(self, cond: PolicyCondition, context: dict[str, Any]) -> bool:
        field_value = self._resolve_field(cond.field, context)
        result = self._apply_operator(cond.operator, field_value, cond.value)
        return not result if cond.negate else result

    def _apply_operator(self, op: str, field_value: Any, cond_value: Any) -> bool:
        if op == "equals":
            return field_value == cond_value
        if op == "not_equals":
            return field_value != cond_value
        if op == "contains":
            if isinstance(field_value, str) and isinstance(cond_value, str):
                return cond_value in field_value
            if isinstance(field_value, list):
                return cond_value in field_value
            return False
        if op == "gt":
            try:
                return field_value > cond_value
            except TypeError:
                return False
        if op == "lt":
            try:
                return field_value < cond_value
            except TypeError:
                return False
        if op == "gte":
            try:
                return field_value >= cond_value
            except TypeError:
                return False
        if op == "lte":
            try:
                return field_value <= cond_value
            except TypeError:
                return False
        if op == "in":
            if isinstance(cond_value, list):
                return field_value in cond_value
            return False
        if op == "not_in":
            if isinstance(cond_value, list):
                return field_value not in cond_value
            return False
        if op == "regex":
            if isinstance(field_value, str) and isinstance(cond_value, str):
                return bool(re.search(cond_value, field_value))
            return False
        if op == "exists":
            return field_value is not None
        return False
