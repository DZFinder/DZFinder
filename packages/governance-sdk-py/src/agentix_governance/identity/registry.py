from __future__ import annotations

import json
from pathlib import Path
from typing import Any


class IdentityRegistry:
    def __init__(self) -> None:
        self._identities: list[dict[str, Any]] = []

    def load_from_dir(self, directory: str) -> list[dict[str, Any]]:
        dir_path = Path(directory)
        self._identities = []
        for file in sorted(dir_path.glob("*.json")):
            data = json.loads(file.read_text(encoding="utf-8"))
            self._identities.append(data)
        return self._identities

    def get_identity(self, did: str) -> dict[str, Any] | None:
        for identity in self._identities:
            if identity.get("did") == did:
                return identity
        return None

    def list_identities(self) -> list[dict[str, Any]]:
        return list(self._identities)
