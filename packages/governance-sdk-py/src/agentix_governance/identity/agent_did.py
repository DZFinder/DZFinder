from __future__ import annotations


class AgentDID:
    METHOD = "agentix"

    @classmethod
    def parse(cls, did_string: str) -> dict:
        parts = did_string.split(":")
        if len(parts) != 4 or parts[0] != "did" or parts[1] != cls.METHOD:
            raise ValueError(f"Invalid AgentiX DID: {did_string}")
        return {
            "method": parts[1],
            "namespace": parts[2],
            "identifier": parts[3],
        }

    @classmethod
    def generate(cls, namespace: str, identifier: str) -> str:
        return f"did:{cls.METHOD}:{namespace}:{identifier}"

    @classmethod
    def is_valid(cls, did_string: str) -> bool:
        try:
            parsed = cls.parse(did_string)
            return bool(parsed["namespace"]) and bool(parsed["identifier"])
        except (ValueError, IndexError):
            return False
