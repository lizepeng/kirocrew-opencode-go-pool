"""Owner-only key store for the OpenCode Go Keys app.

The file lives under the app's data dir and holds the raw keys because the usage
endpoint authenticates with them; it is written atomically with 0600 permissions.
State a previous version wrote (the DeepSeek balance fields) is ignored on read.
"""

from __future__ import annotations

import json
import os
import secrets
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

STATE_VERSION = 1
MAX_LABEL = 60
MAX_KEY = 400


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def empty_state() -> dict[str, Any]:
    return {
        "version": STATE_VERSION,
        "keys": [],
        "activeId": None,
        "usage": {},
        "lastUpdated": "",
    }


def mask_secret(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 10:
        return "*" * len(value)
    return value[:4] + "*" * 4 + value[-4:]


def fresh_id() -> str:
    return "k-" + secrets.token_hex(3)


def read_state(path: Path) -> dict[str, Any]:
    try:
        raw = json.loads(path.read_text("utf-8"))
    except FileNotFoundError:
        return empty_state()
    except (OSError, ValueError):
        return empty_state()
    state = empty_state()
    if not isinstance(raw, dict):
        return state
    for entry in raw.get("keys") or []:
        if not isinstance(entry, dict):
            continue
        key_id = entry.get("id")
        secret = entry.get("secret")
        if not isinstance(key_id, str) or not isinstance(secret, str) or not secret:
            continue
        if any(item["id"] == key_id for item in state["keys"]):
            continue
        state["keys"].append(
            {
                "id": key_id,
                "label": str(entry.get("label") or "")[:MAX_LABEL],
                "secret": secret[:MAX_KEY],
                "createdAt": str(entry.get("createdAt") or ""),
            }
        )
    if isinstance(raw.get("activeId"), str) and any(item["id"] == raw["activeId"] for item in state["keys"]):
        state["activeId"] = raw["activeId"]
    usage = raw.get("usage")
    if isinstance(usage, dict):
        for key_id, snapshot in usage.items():
            if isinstance(snapshot, dict) and any(item["id"] == key_id for item in state["keys"]):
                state["usage"][key_id] = snapshot
    state["lastUpdated"] = str(raw.get("lastUpdated") or "")
    return state


def write_state(path: Path, state: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=path.name + ".", dir=str(path.parent))
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(state, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(temporary, path)
    finally:
        try:
            os.unlink(temporary)
        except FileNotFoundError:
            pass
