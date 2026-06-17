from __future__ import annotations

import hashlib
import json

from .entry import AuditEntry


class MerkleChainVerifier:
    @staticmethod
    def compute_entry_hash(entry: AuditEntry) -> str:
        canonical = json.dumps(
            {
                "entryId": entry.entryId,
                "timestamp": entry.timestamp,
                "eventType": entry.eventType,
                "agentDid": entry.agentDid,
                "action": entry.action,
                "decision": entry.decision,
                "reason": entry.reason,
                "resource": entry.resource,
                "targetDid": entry.targetDid,
                "argumentsHash": entry.argumentsHash,
                "policyDecision": entry.policyDecision,
                "matchedRule": entry.matchedRule,
                "policyVersion": entry.policyVersion,
                "previousHash": entry.previousHash,
                "traceId": entry.traceId,
                "sessionId": entry.sessionId,
                "sandboxId": entry.sandboxId,
            },
            sort_keys=True,
            separators=(",", ":"),
        )
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    def verify_chain(self, entries: list[AuditEntry]) -> bool:
        if not entries:
            return True

        for i, entry in enumerate(entries):
            computed = self.compute_entry_hash(entry)
            if entry.entryHash and computed != entry.entryHash:
                return False

            if i > 0:
                if entry.previousHash != entries[i - 1].entryHash:
                    return False
            elif entry.previousHash:
                return False

        return True
