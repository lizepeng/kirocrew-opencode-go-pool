"""Lifecycle hooks and HTTP routes for the OpenCode Go Keys app.

Routes are structural records (``method``, ``path``, ``handler``) the gateway's
RouteRegistry serves under ``/api/apps/opencode-go-keys`` while the app is enabled;
handlers receive ``(request, ctx)``. Writes go through the host's owner gate.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Awaitable, Callable

from aiohttp import web

from . import harnesses, runtime
from .store import empty_state, fresh_id, now_iso, read_state, write_state

APP_NAME = "opencode-go-keys"
Handler = Callable[[web.Request, Any], Awaitable[web.StreamResponse]]


@dataclass
class Route:
    """One ``backend.hooks.routes`` record, accepted structurally."""

    method: str
    path: str
    handler: Handler


async def on_startup(ctx: Any) -> None:
    """Point the runtime at this app's data dir, load state, then refresh."""
    runtime.set_data_dir(ctx.data_dir)
    try:
        await runtime.read()
        await runtime.refresh_all()
        runtime.start_periodic()
    except Exception:  # noqa: BLE001 - enabling must not die on a network hiccup
        ctx.logger.warning("opencode-go-keys: first refresh failed", exc_info=True)
        runtime.start_periodic()


async def on_shutdown(ctx: Any) -> None:
    await runtime.stop_periodic()


async def _owner(ctx: Any, request: web.Request, operation: str) -> web.StreamResponse | None:
    gate = getattr(ctx, "require_owner", None)
    if not callable(gate):
        return web.json_response({"error": "owner authorization required", "code": "owner_only"}, status=403)
    return await gate(request, operation)


def _json(payload: dict[str, Any]) -> web.Response:
    return web.json_response({"ok": True, "value": payload})


def _error(message: str, status: int = 400, code: str = "bad_request") -> web.Response:
    return web.json_response({"ok": False, "error": message, "code": code}, status=status)


async def _body(request: web.Request) -> dict[str, Any]:
    try:
        data = await request.json()
    except Exception:  # noqa: BLE001 - a bad body is the caller's problem
        return {}
    return data if isinstance(data, dict) else {}


def _clean_label(value: Any, fallback: str) -> str:
    text = str(value or "").strip()
    return (text or fallback)[:60]


def _clean_secret(value: Any) -> str:
    text = str(value or "").strip()
    if text.startswith("OPENCODE_GO_API_KEY="):
        text = text.split("=", 1)[1].strip()
    if not text or any(ch.isspace() for ch in text) or len(text) > 400:
        return ""
    return text


# ── handlers ────────────────────────────────────────────────────────────────


async def _handle_state(request: web.Request, ctx: Any) -> web.Response:
    state = await runtime.read()
    return _json(runtime.wire_state(state))


async def _handle_add(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_add")
    if denied is not None:
        return denied
    body = await _body(request)
    secret = _clean_secret(body.get("key"))
    if not secret:
        return _error("Key 不能为空，也不能包含空格")
    state = await runtime.read()
    if any(entry["secret"] == secret for entry in state["keys"]):
        return _error("这把 Key 已经在列表里了", status=409, code="conflict")
    key_id = fresh_id()
    state["keys"].append(
        {"id": key_id, "label": _clean_label(body.get("label"), "Key %d" % (len(state["keys"]) + 1)),
         "secret": secret, "createdAt": now_iso()}
    )
    if state["activeId"] is None:
        state["activeId"] = key_id
    await runtime.save(state)
    try:
        state = await runtime.refresh_all()
    except Exception:  # noqa: BLE001 - the key is stored; a refresh may retry later
        pass
    return _json(runtime.wire_state(state))


async def _handle_remove(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_remove")
    if denied is not None:
        return denied
    body = await _body(request)
    key_id = str(body.get("id") or "")
    state = await runtime.read()
    index = next((i for i, entry in enumerate(state["keys"]) if entry["id"] == key_id), None)
    if index is None:
        return _error("没有这把 Key", status=404, code="not_found")
    state["keys"].pop(index)
    state["usage"].pop(key_id, None)
    if state["activeId"] == key_id:
        state["activeId"] = state["keys"][0]["id"] if state["keys"] else None
    await runtime.save(state)
    return _json(runtime.wire_state(state))


async def _handle_use(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_use")
    if denied is not None:
        return denied
    body = await _body(request)
    key_id = str(body.get("id") or "")
    state = await runtime.read()
    if not any(entry["id"] == key_id for entry in state["keys"]):
        return _error("没有这把 Key", status=404, code="not_found")
    state["activeId"] = key_id
    await runtime.save(state)
    secret = next(entry["secret"] for entry in state["keys"] if entry["id"] == key_id)
    return _json(_synced_payload(state, secret))


async def _handle_rename(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_rename")
    if denied is not None:
        return denied
    body = await _body(request)
    key_id = str(body.get("id") or "")
    state = await runtime.read()
    entry = next((item for item in state["keys"] if item["id"] == key_id), None)
    if entry is None:
        return _error("没有这把 Key", status=404, code="not_found")
    entry["label"] = _clean_label(body.get("label"), entry["label"] or "Key")
    await runtime.save(state)
    return _json(runtime.wire_state(state))


def _synced_payload(state: dict[str, Any], secret: str) -> dict[str, Any]:
    """The state snapshot plus the result of pushing *secret* to every harness."""
    payload = runtime.wire_state(state)
    result = harnesses.sync_all(secret, state)
    payload["harnesses"] = result["harnesses"]
    payload["harnessErrors"] = result["errors"]
    return payload


async def _handle_harnesses_sync(request: web.Request, ctx: Any) -> web.StreamResponse:
    """Point Claude Code, Codex and Pi at the selected key without changing it."""
    denied = await _owner(ctx, request, "opencode_go_keys_harnesses_sync")
    if denied is not None:
        return denied
    state = await runtime.read()
    active = next((entry for entry in state["keys"] if entry["id"] == state["activeId"]), None)
    if active is None:
        return _error("还没有选中的 Key", status=409, code="no_active_key")
    return _json(_synced_payload(state, active["secret"]))


async def _handle_refresh(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_refresh")
    if denied is not None:
        return denied
    state = await runtime.refresh_all()
    return _json(runtime.wire_state(state))


async def _handle_panel_ready(request: web.Request, ctx: Any) -> web.StreamResponse:
    denied = await _owner(ctx, request, "opencode_go_keys_panel_ready")
    if denied is not None:
        return denied
    runtime.note_panel()
    state = await runtime.read()
    return _json(runtime.wire_state(state))


def register_routes(ctx: Any) -> list[Route]:
    """The routes the gateway serves under ``/api/apps/opencode-go-keys``."""
    return [
        Route("GET", "/state", _handle_state),
        Route("POST", "/add", _handle_add),
        Route("POST", "/remove", _handle_remove),
        Route("POST", "/use", _handle_use),
        Route("POST", "/rename", _handle_rename),
        Route("POST", "/refresh", _handle_refresh),
        Route("POST", "/panel-ready", _handle_panel_ready),
        Route("POST", "/harnesses-sync", _handle_harnesses_sync),
    ]
