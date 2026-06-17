from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import BaseModel


class AuditEntry(BaseModel):
    entryId: str
    timestamp: str
    eventType: str
    agentDid: str
    action: str
    decision: str
    reason: str = ""
    resource: str = ""
    targetDid: str = ""
    argumentsHash: str = ""
    policyDecision: str = ""
    matchedRule: str = ""
    policyVersion: str = ""
    previousHash: str = ""
    entryHash: str = ""
    traceId: str = ""
    sessionId: str = ""
    sandboxId: str = ""
    metadata: dict[str, Any] = {}


def load_from_jsonl(path: str) -> list[AuditEntry]:
    entries: list[AuditEntry] = []
    file_path = Path(path)
    for line in file_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            data = json.loads(line)
            entries.append(AuditEntry.model_validate(data))
    return entries
