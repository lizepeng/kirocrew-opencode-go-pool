"""Which OpenCode Go key each harness spends — and how a switch reaches it.

Kiro Crew can drive Claude Code, Codex and Pi. Each CLI keeps its own
credentials, so selecting a key here rewrites the credential store of all three,
atomically, with one backup of each original file:

- Claude Code — ``~/.claude/settings.json``: ``env.ANTHROPIC_AUTH_TOKEN`` (the
  base URL stays the operator's);
- Codex — ``~/.codex/config.toml``: a managed ``opencode-go`` model provider
  carrying the key as ``experimental_bearer_token``, plus top-level ``model`` /
  ``model_provider`` so new sessions default to it;
- Pi — ``~/.pi/agent/auth.json``: the ``opencode-go`` API-key credential (Pi's
  built-in provider), and missing ``defaultProvider`` / ``defaultModel`` in
  ``settings.json``.

A store that already holds a non-OpenCode credential is never overwritten: the
switch reports an error for that harness and leaves its file alone.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
from pathlib import Path
from typing import Any

try:  # Python 3.11+
    import tomllib
except ModuleNotFoundError:  # pragma: no cover
    tomllib = None  # type: ignore[assignment]

BACKUP_SUFFIX = ".ocgk-backup"
OPENCODE_MARKERS = ("opencode.ai",)

CODEX_PROVIDER_ID = "opencode-go"
CODEX_BASE_URL = "https://opencode.ai/inference/go/openai/v1"
CODEX_MODEL = "deepseek-v4.1-flash"
CODEX_BEGIN = "# >>> opencode-go-keys (managed) >>>"
CODEX_END = "# <<< opencode-go-keys (managed) <<<"

PI_PROVIDER_ID = "opencode-go"
PI_MODEL = "deepseek-v4.1-flash"

HARNESS_NAMES = {"claude": "Claude Code", "codex": "Codex", "pi": "Pi"}
HARNESS_ORDER = ("claude", "codex", "pi")


class HarnessError(RuntimeError):
    """A refusal or failure the page can show as-is."""


# ── paths (each overridable, which is also how the checks isolate them) ─────


def claude_path() -> Path:
    override = os.environ.get("OCGK_CLAUDE_SETTINGS", "").strip()
    if override:
        return Path(override).expanduser()
    return Path.home() / ".claude" / "settings.json"


def codex_path() -> Path:
    override = os.environ.get("OCGK_CODEX_CONFIG", "").strip()
    if override:
        return Path(override).expanduser()
    home = os.environ.get("CODEX_HOME", "").strip()
    base = Path(home).expanduser() if home else Path.home() / ".codex"
    return base / "config.toml"


def pi_agent_dir() -> Path:
    override = os.environ.get("OCGK_PI_AGENT_DIR", "").strip()
    if override:
        return Path(override).expanduser()
    home = os.environ.get("PI_CODING_AGENT_DIR", "").strip()
    return Path(home).expanduser() if home else Path.home() / ".pi" / "agent"


# ── shared helpers ──────────────────────────────────────────────────────────


def _mask(secret: str) -> str:
    if secret == "":
        return ""
    if len(secret) <= 8:
        return "****"
    return secret[:4] + "****" + secret[-4:]


def _looks_like_opencode(token: str, base_url: str = "") -> bool:
    if token.startswith("oc_"):
        return True
    return any(marker in base_url for marker in OPENCODE_MARKERS)


def _match_key(state: dict[str, Any], token: str) -> dict[str, Any] | None:
    if token == "":
        return None
    return next((entry for entry in state.get("keys", []) if entry.get("secret") == token), None)


def _backup_once(path: Path) -> None:
    backup = path.with_name(path.name + BACKUP_SUFFIX)
    if backup.exists():
        return
    backup.write_bytes(path.read_bytes())
    os.chmod(backup, 0o600)


def _atomic_write(path: Path, text: str, mode: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(prefix="." + path.name + ".", dir=str(path.parent))
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, mode)
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def _mode_of(path: Path, default: int) -> int:
    try:
        return path.stat().st_mode & 0o777 or default
    except OSError:
        return default


def _snapshot(harness_id: str, path: Path) -> dict[str, Any]:
    return {
        "id": harness_id,
        "name": HARNESS_NAMES[harness_id],
        "path": str(path),
        "exists": path.exists(),
        "masked": "",
        "keyId": "",
        "keyLabel": "",
        "matchesActive": False,
        "managed": False,
        "error": "",
    }


def _fill_key(snapshot: dict[str, Any], state: dict[str, Any], token: str, base_url: str = "") -> None:
    matched = _match_key(state, token)
    managed = token != "" and _looks_like_opencode(token, base_url)
    snapshot.update(
        {
            "masked": _mask(token),
            "managed": managed,
            "keyId": matched.get("id", "") if matched else "",
            "keyLabel": matched.get("label", "") if matched else "",
            "matchesActive": bool(matched) and matched.get("id") == state.get("activeId"),
        }
    )


# ── Claude Code ─────────────────────────────────────────────────────────────


def _read_json(path: Path, label: str) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except OSError as error:
        raise HarnessError("读不了 " + str(path) + "：" + str(error)) from error
    except ValueError as error:
        raise HarnessError(label + " 不是合法 JSON，未改动") from error
    if not isinstance(data, dict):
        raise HarnessError(label + " 不是 JSON 对象，未改动")
    return data


def _claude_status(state: dict[str, Any]) -> dict[str, Any]:
    path = claude_path()
    info = _snapshot("claude", path)
    if not path.exists():
        return info
    try:
        data = _read_json(path, str(path))
    except HarnessError as error:
        info["error"] = str(error)
        return info
    env = data.get("env") if isinstance(data.get("env"), dict) else {}
    token = env.get("ANTHROPIC_AUTH_TOKEN") if isinstance(env.get("ANTHROPIC_AUTH_TOKEN"), str) else ""
    base_url = env.get("ANTHROPIC_BASE_URL") if isinstance(env.get("ANTHROPIC_BASE_URL"), str) else ""
    _fill_key(info, state, token, base_url)
    if token != "" and not info["managed"]:
        info["error"] = "Claude Code 当前的凭据不是 OpenCode Go 的 Key，未纳入管理"
    return info


def _claude_sync(secret: str, state: dict[str, Any]) -> dict[str, Any]:
    path = claude_path()
    if not path.exists():
        raise HarnessError("没找到 " + str(path) + "，先把 Claude Code 配置好再来切 Key")
    data = _read_json(path, str(path))
    env = data.get("env")
    if not isinstance(env, dict):
        env = {}
        data["env"] = env
    existing = env.get("ANTHROPIC_AUTH_TOKEN") if isinstance(env.get("ANTHROPIC_AUTH_TOKEN"), str) else ""
    base_url = env.get("ANTHROPIC_BASE_URL") if isinstance(env.get("ANTHROPIC_BASE_URL"), str) else ""
    if existing != "" and not _looks_like_opencode(existing, base_url):
        raise HarnessError("Claude Code 现在用的是非 OpenCode 的凭据，为安全起见没有覆盖")
    if existing == secret:
        return _claude_status(state)
    try:
        _backup_once(path)
    except OSError as error:
        raise HarnessError("备份 " + str(path) + " 失败：" + str(error)) from error
    env["ANTHROPIC_AUTH_TOKEN"] = secret
    payload = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    try:
        _atomic_write(path, payload, _mode_of(path, 0o600))
    except OSError as error:
        raise HarnessError("写 " + str(path) + " 失败：" + str(error)) from error
    return _claude_status(state)


# ── Codex ───────────────────────────────────────────────────────────────────

_CODEX_MANAGED_RE = re.compile(
    re.escape(CODEX_BEGIN) + r"\n.*?" + re.escape(CODEX_END) + r"\n?",
    re.DOTALL,
)
_CODEX_PROVIDER_HEADER_RE = re.compile(
    r"^\[\s*model_providers\s*\.\s*(?:\"opencode-go\"|'opencode-go'|opencode-go)\s*\]\s*(?:#.*)?$"
)


def _strip_managed(text: str) -> str:
    return _CODEX_MANAGED_RE.sub("", text)


def _remove_table(text: str, header_re: re.Pattern[str]) -> str:
    out: list[str] = []
    skipping = False
    for line in text.splitlines(keepends=True):
        if line.lstrip().startswith("["):
            skipping = bool(header_re.match(line.strip()))
        if not skipping:
            out.append(line)
    return "".join(out)


def _managed_blocks(text: str) -> list[str]:
    return [match.group(0) for match in _CODEX_MANAGED_RE.finditer(text)]


def _legacy_managed_top(blocks: list[str]) -> dict[str, str]:
    """The old managed top block carried model/model_provider as raw TOML values."""
    out: dict[str, str] = {}
    for block in blocks:
        if "[model_providers" in block:
            continue
        for match in re.finditer(r"(?m)^\s*(model|model_provider)\s*=\s*(.+?)\s*$", block):
            out[match.group(1)] = match.group(2)
    return out


def _top_assign(head: str, key: str) -> str:
    match = re.search(r"(?m)^\s*" + re.escape(key) + r"\s*=\s*(.+?)\s*$", head)
    return match.group(1) if match else ""


def _render_codex(existing: str, secret: str) -> str:
    """Rewrite only the managed provider table; seed model/provider once.

    Everything else in ``config.toml`` — the model the operator or Codex chose,
    ``model_provider``, ``model_reasoning_effort``, compaction limits, a custom
    ``model_catalog_json`` — stays exactly as written. The old managed top block
    (model + model_provider) is migrated to plain top-level lines the first time
    this runs, so later switches never override them.
    """
    blocks = _managed_blocks(existing)
    legacy = _legacy_managed_top(blocks)
    text = _strip_managed(existing)
    lines = text.splitlines(keepends=True)
    head_end = next((i for i, line in enumerate(lines) if line.lstrip().startswith("[")), len(lines))
    head = "".join(lines[:head_end]).strip("\n")
    rest = _remove_table("".join(lines[head_end:]), _CODEX_PROVIDER_HEADER_RE).strip("\n")
    seeds: list[str] = []
    if _top_assign(head, "model_provider") == "":
        seeds.append("model_provider = " + legacy.get("model_provider", json.dumps(CODEX_PROVIDER_ID)))
    if _top_assign(head, "model") == "":
        seeds.append("model = " + legacy.get("model", json.dumps(CODEX_MODEL)))
    table = "\n".join(
        [
            CODEX_BEGIN,
            f"[model_providers.{CODEX_PROVIDER_ID}]",
            'name = "OpenCode Go"',
            f'base_url = "{CODEX_BASE_URL}"',
            'wire_api = "responses"',
            f"experimental_bearer_token = {json.dumps(secret)}",
            CODEX_END,
        ]
    )
    chunks: list[str] = []
    if seeds:
        chunks.append("\n".join(seeds))
    if head:
        chunks.append(head)
    if rest:
        chunks.append(rest)
    chunks.append(table)
    return "\n\n".join(chunks) + "\n"


def _parse_codex(path: Path) -> dict[str, Any]:
    if tomllib is None:  # pragma: no cover
        raise HarnessError("这个 Python 读不了 TOML（需要 3.11+）")
    try:
        return tomllib.loads(path.read_text(encoding="utf-8"))
    except OSError as error:
        raise HarnessError("读不了 " + str(path) + "：" + str(error)) from error
    except (tomllib.TOMLDecodeError, ValueError) as error:
        raise HarnessError("Codex 的 config.toml 不是合法 TOML，未改动") from error


def _codex_provider(data: dict[str, Any]) -> dict[str, Any]:
    providers = data.get("model_providers")
    provider = providers.get(CODEX_PROVIDER_ID) if isinstance(providers, dict) else None
    return provider if isinstance(provider, dict) else {}


def _codex_token(provider: dict[str, Any]) -> str:
    token = provider.get("experimental_bearer_token")
    if isinstance(token, str):
        return token
    env_key = provider.get("env_key")
    if isinstance(env_key, str):
        value = os.environ.get(env_key, "")
        if value:
            return value
    return ""


def _codex_status(state: dict[str, Any]) -> dict[str, Any]:
    path = codex_path()
    info = _snapshot("codex", path)
    if not path.exists():
        return info
    try:
        data = _parse_codex(path)
    except HarnessError as error:
        info["error"] = str(error)
        return info
    provider = _codex_provider(data)
    token = _codex_token(provider)
    base_url = provider.get("base_url") if isinstance(provider.get("base_url"), str) else ""
    _fill_key(info, state, token, base_url)
    if token != "" and not info["managed"]:
        info["error"] = "Codex 的 opencode-go 凭据不是 OpenCode 的 Key，未纳入管理"
    if info["managed"] and data.get("model_provider") != CODEX_PROVIDER_ID:
        info["error"] = "Codex 的 model_provider 不是 opencode-go"
    return info


def _codex_sync(secret: str, state: dict[str, Any]) -> dict[str, Any]:
    path = codex_path()
    try:
        existing = path.read_text(encoding="utf-8") if path.exists() else ""
    except OSError as error:
        raise HarnessError("读不了 " + str(path) + "：" + str(error)) from error
    if existing != "":
        # Refuse before touching a config whose opencode-go provider holds a
        # non-OpenCode credential.
        try:
            parsed = _parse_codex(path)
        except HarnessError:
            raise
        provider = _codex_provider(parsed)
        current = _codex_token(provider)
        base_url = provider.get("base_url") if isinstance(provider.get("base_url"), str) else ""
        if current != "" and not _looks_like_opencode(current, base_url):
            raise HarnessError("Codex 的 opencode-go provider 现在用的是非 OpenCode 的凭据，没有覆盖")
    rendered = _render_codex(existing, secret)
    if tomllib is not None:
        try:
            check = tomllib.loads(rendered)
        except (tomllib.TOMLDecodeError, ValueError) as error:
            raise HarnessError("生成的 Codex 配置校验失败，未写入") from error
        provider = _codex_provider(check)
        if provider.get("experimental_bearer_token") != secret:
            raise HarnessError("生成的 Codex 配置校验失败，未写入")
    if rendered == existing:
        return _codex_status(state)
    try:
        if path.exists():
            _backup_once(path)
        _atomic_write(path, rendered, _mode_of(path, 0o600))
    except OSError as error:
        raise HarnessError("写 " + str(path) + " 失败：" + str(error)) from error
    return _codex_status(state)


# ── Pi ──────────────────────────────────────────────────────────────────────


def _pi_auth_path() -> Path:
    return pi_agent_dir() / "auth.json"


def _pi_settings_path() -> Path:
    return pi_agent_dir() / "settings.json"


def _pi_status(state: dict[str, Any]) -> dict[str, Any]:
    path = _pi_auth_path()
    info = _snapshot("pi", path)
    if not path.exists():
        return info
    try:
        data = _read_json(path, "Pi 的 auth.json")
    except HarnessError as error:
        info["error"] = str(error)
        return info
    credential = data.get(PI_PROVIDER_ID)
    if isinstance(credential, dict) and credential.get("type") == "api_key":
        token = credential.get("key") if isinstance(credential.get("key"), str) else ""
        _fill_key(info, state, token)
        if token != "" and not info["managed"]:
            info["error"] = "Pi 的 opencode-go 凭据不是 OpenCode Go 的 Key，未纳入管理"
    elif isinstance(credential, dict) and credential.get("type") == "oauth":
        info["error"] = "Pi 的 opencode-go 用的是 OAuth 登录，未纳入管理"
    return info


def _pi_sync(secret: str, state: dict[str, Any]) -> dict[str, Any]:
    directory = pi_agent_dir()
    auth_path = _pi_auth_path()
    settings_path = _pi_settings_path()
    auth = _read_json(auth_path, "Pi 的 auth.json") if auth_path.exists() else {}
    existing = auth.get(PI_PROVIDER_ID)
    if isinstance(existing, dict):
        kind = existing.get("type")
        current = existing.get("key") if isinstance(existing.get("key"), str) else ""
        if kind == "oauth":
            raise HarnessError("Pi 的 opencode-go 现在是 OAuth 登录，没有覆盖")
        if current != "" and not _looks_like_opencode(current):
            raise HarnessError("Pi 的 opencode-go 凭据不是 OpenCode Go 的 Key，没有覆盖")
    settings = _read_json(settings_path, "Pi 的 settings.json") if settings_path.exists() else {}
    new_settings = dict(settings)
    if not isinstance(new_settings.get("defaultProvider"), str) or new_settings.get("defaultProvider") == "":
        new_settings["defaultProvider"] = PI_PROVIDER_ID
    if not isinstance(new_settings.get("defaultModel"), str) or new_settings.get("defaultModel") == "":
        new_settings["defaultModel"] = PI_MODEL
    try:
        directory.mkdir(parents=True, exist_ok=True)
        new_auth = dict(auth)
        new_auth[PI_PROVIDER_ID] = {"type": "api_key", "key": secret}
        if new_auth != auth:
            if auth_path.exists():
                _backup_once(auth_path)
            _atomic_write(auth_path, json.dumps(new_auth, ensure_ascii=False, indent=2) + "\n", _mode_of(auth_path, 0o600))
        if new_settings != settings:
            if settings_path.exists():
                _backup_once(settings_path)
            _atomic_write(settings_path, json.dumps(new_settings, ensure_ascii=False, indent=2) + "\n", _mode_of(settings_path, 0o600))
    except OSError as error:
        raise HarnessError("写 Pi 配置失败：" + str(error)) from error
    return _pi_status(state)


# ── the three together ──────────────────────────────────────────────────────

_OPERATIONS = {
    "claude": (_claude_status, _claude_sync),
    "codex": (_codex_status, _codex_sync),
    "pi": (_pi_status, _pi_sync),
}


def status_all(state: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """What each harness holds right now (never raises)."""
    out: dict[str, dict[str, Any]] = {}
    for harness_id in HARNESS_ORDER:
        status_fn = _OPERATIONS[harness_id][0]
        try:
            out[harness_id] = status_fn(state)
        except Exception as error:  # noqa: BLE001 - a read must never break the page
            info = _snapshot(harness_id, Path(""))
            info["error"] = str(error)
            out[harness_id] = info
    return out


def sync_all(secret: str, state: dict[str, Any]) -> dict[str, Any]:
    """Point every harness at *secret*; each independently, failures reported."""
    harnesses: dict[str, dict[str, Any]] = {}
    errors: dict[str, str] = {}
    for harness_id in HARNESS_ORDER:
        status_fn, sync_fn = _OPERATIONS[harness_id]
        try:
            harnesses[harness_id] = sync_fn(secret, state)
        except HarnessError as error:
            errors[harness_id] = str(error)
            info = status_fn(state)
            info["error"] = str(error)
            harnesses[harness_id] = info
        except Exception as error:  # noqa: BLE001 - one harness must not block the others
            errors[harness_id] = str(error)
            info = status_fn(state)
            info["error"] = str(error)
            harnesses[harness_id] = info
    return {"harnesses": harnesses, "errors": errors}
