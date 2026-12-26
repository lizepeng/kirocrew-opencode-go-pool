"""Process-wide runtime shared by this app's routes and lifecycle hooks.

The gateway executes each hook entry's file into a fresh module (``load_app_module``),
so ``backend/hooks.py`` is not one instance: what the startup hook builds must live
in a module no hook entry names, which is this one.
"""

from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Any

from . import harnesses as harnesses_mod
from .store import empty_state, mask_secret, now_iso, read_state, write_state
from .upstream import UpstreamError, fetch_usage

logger = logging.getLogger("kirocrew.app.opencode-go-keys")

REFRESH_SECONDS = 300

_state_path: Path | None = None
_lock: asyncio.Lock | None = None
_refresh_task: asyncio.Task | None = None
_refreshing = False
#: Last time the desktop panel page mounted and called the reveal handshake.
_panel_seen = ""


def set_data_dir(directory: str | Path) -> None:
    global _state_path
    _state_path = Path(directory) / "keys.json"


def state_path() -> Path:
    if _state_path is None:
        raise RuntimeError("opencode-go-keys: data dir not initialised")
    return _state_path


def lock() -> asyncio.Lock:
    global _lock
    if _lock is None or _lock._get_loop() is not asyncio.get_event_loop():  # type: ignore[attr-defined]
        _lock = asyncio.Lock()
    return _lock


async def read() -> dict[str, Any]:
    return await asyncio.to_thread(read_state, state_path())


async def save(state: dict[str, Any]) -> None:
    await asyncio.to_thread(write_state, state_path(), state)


def note_panel() -> None:
    global _panel_seen
    _panel_seen = now_iso()


def panel_seen() -> str:
    return _panel_seen


def wire_state(state: dict[str, Any]) -> dict[str, Any]:
    """The page-facing snapshot: secrets masked, readings attached."""
    keys = []
    for entry in state["keys"]:
        snapshot = state["usage"].get(entry["id"]) or {}
        keys.append(
            {
                "id": entry["id"],
                "label": entry["label"],
                "masked": mask_secret(entry["secret"]),
                "active": state["activeId"] == entry["id"],
                "createdAt": entry["createdAt"],
                "usage": snapshot.get("usage"),
                "usageError": snapshot.get("error", ""),
                "usageAt": snapshot.get("at", ""),
            }
        )
    try:
        harness_snapshot = harnesses_mod.status_all(state)
    except Exception as error:  # noqa: BLE001 - a read must never break the page
        harness_snapshot = {
            harness_id: {
                "id": harness_id, "name": name, "path": "", "exists": False, "masked": "",
                "keyId": "", "keyLabel": "", "matchesActive": False, "managed": False,
                "error": str(error),
            }
            for harness_id, name in harnesses_mod.HARNESS_NAMES.items()
        }
    return {
        "version": state["version"],
        "keys": keys,
        "activeId": state["activeId"],
        "lastUpdated": state["lastUpdated"],
        "refreshing": _refreshing,
        "panelSeen": _panel_seen,
        "harnesses": harness_snapshot,
    }


async def refresh_all() -> dict[str, Any]:
    """Fetch the usage windows for every stored key, then persist."""
    global _refreshing
    if _refreshing:
        return await read()
    _refreshing = True
    try:
        async with lock():
            state = await read()
            for entry in state["keys"]:
                try:
                    usage = await fetch_usage(entry["secret"])
                    state["usage"][entry["id"]] = {"usage": usage, "error": "", "at": now_iso()}
                except UpstreamError as error:
                    # A failed refresh keeps the last good reading on screen; the
                    # error rides along so the page can say it is stale.
                    previous = state["usage"].get(entry["id"]) or {}
                    state["usage"][entry["id"]] = {
                        "usage": previous.get("usage"),
                        "error": str(error),
                        "at": previous.get("at", ""),
                    }
            state["lastUpdated"] = now_iso()
            await save(state)
            return state
    finally:
        _refreshing = False


async def periodic() -> None:
    while True:
        try:
            await asyncio.sleep(REFRESH_SECONDS)
            await refresh_all()
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001 - a background refresh must never die
            logger.warning("opencode-go-keys: background refresh failed", exc_info=True)


def start_periodic() -> None:
    global _refresh_task
    if _refresh_task is not None and not _refresh_task.done():
        return
    _refresh_task = asyncio.create_task(periodic())


async def stop_periodic() -> None:
    global _refresh_task
    task, _refresh_task = _refresh_task, None
    if task is None or task.done():
        return
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
