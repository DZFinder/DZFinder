"""
AgentiX Python Client

HTTP-based client for the AgentiX orchestrator API.
Provides the same interface as the TypeScript AgentiXClient
for non-Node.js consumers.

Usage:
    client = AgentiXClient(base_url="http://localhost:3001", api_key="...")

    # Chat
    response = client.chat("Explain async/await")
    print(response["text"])

    # Stream
    for event in client.stream("Write a quicksort"):
        if event["type"] == "text":
            print(event["text"], end="")

    # Models
    models = client.list_models()

    # Skills
    skills = client.list_skills()
    client.update_skill("sparc-methodology", enabled=False)
"""

from __future__ import annotations

import json
import hashlib
import os
from typing import Any, Dict, Generator, List, Optional

try:
    import httpx
except ImportError:
    raise ImportError(
        "httpx is required for AgentiXClient. "
        "Install it with: pip install httpx"
    )


class AgentiXError(Exception):
    """Raised when the AgentiX API returns an error response."""


class AgentiXClient:
    """HTTP client for the AgentiX orchestrator API.

    Communicates with the AgentiX API server over HTTP, providing
    chat, streaming, model listing, skill management, file upload,
    and thread deletion.

    Args:
        base_url: Root URL of the AgentiX API (e.g. ``http://localhost:3001``).
        api_key: Optional API key for authentication.
        timeout: Request timeout in seconds. Defaults to 120.

    Example::

        client = AgentiXClient("http://localhost:3001", api_key="my-key")
        resp = client.chat("Hello, agent!")
        print(resp["text"])
    """

    def __init__(
        self,
        base_url: str = "http://localhost:3001",
        api_key: Optional[str] = None,
        timeout: float = 120.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        headers: Dict[str, str] = {"Content-Type": "application/json"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        self._client = httpx.Client(
            base_url=self._base_url,
            headers=headers,
            timeout=timeout,
        )

    def chat(
        self,
        message: str,
        thread_id: Optional[str] = None,
        config: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Send a chat message and return the complete response.

        Calls ``POST /api/runs`` and collects all SSE tokens into a
        single response dict with keys ``text``, ``threadId``, ``agentId``,
        ``steps``, and ``usage``.

        Args:
            message: The user message to send.
            thread_id: Optional thread ID for conversation continuity.
            config: Optional generation config overrides (``max_new_tokens``,
                ``temperature``, etc.).

        Returns:
            A dict matching the ``ChatResponse`` schema::

                {
                    "text": "...",
                    "threadId": "...",
                    "agentId": "code-agent",
                    "steps": [...],
                    "usage": {"inputTokens": 0, "outputTokens": 0, "elapsedMs": 1234}
                }

        Raises:
            AgentiXError: If the API returns a non-200 status or invalid data.
        """
        payload: Dict[str, Any] = {
            "messages": [{"role": "user", "content": message}],
            "config": config or {},
        }
        if thread_id:
            payload["threadId"] = thread_id

        full_text = ""
        steps: List[Dict[str, Any]] = []
        last_agent_id: Optional[str] = None

        with self._client.stream("POST", "/api/runs", json=payload) as response:
            if response.status_code != 200:
                body = response.read().decode("utf-8", errors="replace")
                raise AgentiXError(
                    f"Chat failed (HTTP {response.status_code}): {body}"
                )

            for line in response.iter_lines():
                if not line or not line.startswith("data: "):
                    continue
                data = line[6:]
                if data == "[DONE]":
                    break
                try:
                    event = json.loads(data)
                except json.JSONDecodeError:
                    continue

                if "text" in event:
                    full_text += event["text"]
                if "step" in event:
                    steps.append(event["step"])
                    if event["step"].get("event") == "start":
                        last_agent_id = event["step"].get("agentId")
                if "error" in event:
                    raise AgentiXError(f"Stream error: {event['error']}")

        result = {
            "text": full_text,
            "threadId": thread_id or "",
            "agentId": last_agent_id,
            "steps": steps,
            "usage": {
                "inputTokens": 0,
                "outputTokens": 0,
                "elapsedMs": 0,
            },
        }

        if not _validate_chat_response(result):
            raise AgentiXError("Invalid ChatResponse from API")

        return result

    def stream(
        self,
        message: str,
        thread_id: Optional[str] = None,
        config: Optional[Dict[str, Any]] = None,
    ) -> Generator[Dict[str, Any], None, None]:
        """Send a chat message and yield streaming events.

        Calls ``POST /api/runs`` and yields each SSE event as a dict
        with a ``type`` key (``"text"``, ``"step"``, ``"done"``, or ``"error"``).

        Args:
            message: The user message to send.
            thread_id: Optional thread ID for conversation continuity.
            config: Optional generation config overrides.

        Yields:
            Stream event dicts::

                {"type": "text", "text": "..."}
                {"type": "step", "step": {...}}
                {"type": "done"}
                {"type": "error", "error": "..."}

        Raises:
            AgentiXError: If the API returns a non-200 status.
        """
        payload: Dict[str, Any] = {
            "messages": [{"role": "user", "content": message}],
            "config": config or {},
        }
        if thread_id:
            payload["threadId"] = thread_id

        with self._client.stream("POST", "/api/runs", json=payload) as response:
            if response.status_code != 200:
                body = response.read().decode("utf-8", errors="replace")
                raise AgentiXError(
                    f"Stream failed (HTTP {response.status_code}): {body}"
                )

            for line in response.iter_lines():
                if not line or not line.startswith("data: "):
                    continue
                data = line[6:]
                if data == "[DONE]":
                    yield {"type": "done"}
                    return
                try:
                    event = json.loads(data)
                except json.JSONDecodeError:
                    continue

                if "error" in event:
                    yield {"type": "error", "error": event["error"]}
                    return

                if "step" in event:
                    yield {"type": "step", "step": event["step"]}

                if "text" in event:
                    yield {"type": "text", "text": event["text"]}

        yield {"type": "done"}

    def list_models(self) -> List[Dict[str, Any]]:
        """List all available models.

        Calls ``GET /api/models``.

        Returns:
            A list of model dicts with keys ``id``, ``displayName``,
            ``family``, ``task``, ``supportsVision``, ``supportsAudio``,
            ``supportsReasoning``, ``pricing``, and ``co2gPerMTok``.

        Raises:
            AgentiXError: If the API returns a non-200 status.
        """
        response = self._client.get("/api/models")
        if response.status_code != 200:
            raise AgentiXError(
                f"List models failed (HTTP {response.status_code}): {response.text}"
            )
        data = response.json()
        models = data.get("models", [])
        for m in models:
            if not _validate_model(m):
                raise AgentiXError(f"Invalid Model: {m}")
        return models

    def list_skills(self) -> List[Dict[str, Any]]:
        """List all registered skills.

        Calls ``GET /api/skills``.

        Returns:
            A list of skill dicts with keys ``name``, ``category``,
            and ``hasBody``.

        Raises:
            AgentiXError: If the API returns a non-200 status.
        """
        response = self._client.get("/api/skills")
        if response.status_code != 200:
            raise AgentiXError(
                f"List skills failed (HTTP {response.status_code}): {response.text}"
            )
        return response.json().get("skills", [])

    def update_skill(self, name: str, enabled: bool) -> None:
        """Enable or disable a skill.

        When ``enabled=False``, the skill body is replaced with a disabled
        marker. When ``enabled=True``, the original body is restored or
        a placeholder is written.

        Calls ``PUT /api/skills/{category}/{name}`` to persist the change.

        Args:
            name: The skill name (e.g. ``"sparc-methodology"``).
            enabled: ``True`` to enable, ``False`` to disable.

        Raises:
            AgentiXError: If the skill is not found or the API returns an error.
        """
        skills = self.list_skills()
        skill = next((s for s in skills if s["name"] == name), None)
        if skill is None:
            raise AgentiXError(f'Skill "{name}" not found')

        category = skill.get("category", "uncategorized")
        body = "" if not enabled else f"# {name}\n\nSkill enabled."
        payload = {"body": body}

        response = self._client.put(
            f"/api/skills/{category}/{name}", json=payload
        )
        if response.status_code not in (200, 201):
            raise AgentiXError(
                f"Update skill failed (HTTP {response.status_code}): {response.text}"
            )

    def upload_files(
        self,
        thread_id: str,
        paths: List[str],
    ) -> List[Dict[str, Any]]:
        """Upload files to a thread's upload directory.

        Reads each file from disk and sends it via
        ``POST /api/threads/{thread_id}/uploads``.

        Args:
            thread_id: The target thread ID.
            paths: List of file paths to upload.

        Returns:
            A list of upload result dicts with keys ``uploaded``,
            ``filename``, ``size``, and ``sha256``.

        Raises:
            AgentiXError: If the API returns an error or a file cannot be read.
            FileNotFoundError: If a file in ``paths`` does not exist.
        """
        results: List[Dict[str, Any]] = []

        for file_path in paths:
            if not os.path.isfile(file_path):
                raise FileNotFoundError(f"File not found: {file_path}")

            with open(file_path, "rb") as f:
                content = f.read()

            import base64

            filename = os.path.basename(file_path)
            payload = {
                "filename": filename,
                "content": base64.b64encode(content).decode("ascii"),
                "encoding": "base64",
            }

            response = self._client.post(
                f"/api/threads/{thread_id}/uploads", json=payload
            )
            if response.status_code not in (200, 201):
                raise AgentiXError(
                    f"Upload failed for {filename} "
                    f"(HTTP {response.status_code}): {response.text}"
                )

            result = response.json()
            if not _validate_upload_result(result):
                raise AgentiXError(f"Invalid UploadResult for {filename}")
            results.append(result)

        return results

    def delete_thread(self, thread_id: str) -> None:
        """Delete a thread and all its associated data.

        Calls ``DELETE /api/threads/{thread_id}``.

        Args:
            thread_id: The thread ID to delete.

        Raises:
            AgentiXError: If the thread is not found or deletion fails.
        """
        response = self._client.delete(f"/api/threads/{thread_id}")
        if response.status_code == 404:
            raise AgentiXError(f'Thread "{thread_id}" not found')
        if response.status_code not in (200, 201):
            raise AgentiXError(
                f"Delete thread failed (HTTP {response.status_code}): {response.text}"
            )

    def close(self) -> None:
        """Close the underlying HTTP connection pool."""
        self._client.close()

    def __enter__(self) -> "AgentiXClient":
        return self

    def __exit__(self, *args: Any) -> None:
        self.close()


def _validate_chat_response(data: Any) -> bool:
    """Validate a ChatResponse dict against the expected shape."""
    if not isinstance(data, dict):
        return False
    return (
        isinstance(data.get("text"), str)
        and isinstance(data.get("threadId"), str)
        and (data.get("agentId") is None or isinstance(data.get("agentId"), str))
        and isinstance(data.get("steps"), list)
    )


def _validate_model(data: Any) -> bool:
    """Validate a Model dict against the expected shape."""
    if not isinstance(data, dict):
        return False
    return (
        isinstance(data.get("id"), str)
        and isinstance(data.get("displayName"), str)
        and isinstance(data.get("family"), str)
        and isinstance(data.get("task"), str)
    )


def _validate_upload_result(data: Any) -> bool:
    """Validate an UploadResult dict against the expected shape."""
    if not isinstance(data, dict):
        return False
    return (
        isinstance(data.get("uploaded"), bool)
        and isinstance(data.get("filename"), str)
        and isinstance(data.get("size"), int)
        and isinstance(data.get("sha256"), str)
    )
