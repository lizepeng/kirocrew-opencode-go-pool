"""Upstream calls: the OpenCode Go usage windows."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import aiohttp

USAGE_URL = "https://opencode.ai/zen/go/v1/usage"
TIMEOUT_SECS = 15.0
USER_AGENT = "kirocrew-app-opencode-go-keys/0.1.0"


class UpstreamError(Exception):
    """A readable failure from one of the two upstream endpoints."""


def _pick_window(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    percent = raw.get("percent")
    if not isinstance(percent, (int, float)):
        try:
            percent = float(percent)
        except (TypeError, ValueError):
            return None
    reset = raw.get("resetsAt") or raw.get("resets_at")
    return {"percent": float(percent), "resetsAt": reset if isinstance(reset, str) else ""}


def _network_error(what: str, error: BaseException) -> UpstreamError:
    """A readable message for one failed request, keeping the original cause."""
    text = str(error)
    if isinstance(error, asyncio.TimeoutError):
        return UpstreamError(what + "超时（%d 秒）" % TIMEOUT_SECS)
    if "nodename nor servname" in text or "Name or service not known" in text or "getaddrinfo" in text:
        return UpstreamError(what + "DNS 解析失败：这台机器（或网关进程）暂时解析不了该域名，稍后会自动重试")
    return UpstreamError(what + "请求失败：" + text)


async def _get(url: str, secret: str, what: str) -> tuple[int, str]:
    """GET once with a small retry ladder for transient DNS/connection faults."""
    headers = {"authorization": "Bearer " + secret, "accept": "application/json", "user-agent": USER_AGENT}
    timeout = aiohttp.ClientTimeout(total=TIMEOUT_SECS)
    last: BaseException | None = None
    for attempt in range(3):
        try:
            async with aiohttp.ClientSession(timeout=timeout, headers=headers) as session:
                async with session.get(url, allow_redirects=False) as response:
                    return response.status, await response.text()
        except (asyncio.TimeoutError, aiohttp.ClientError, OSError) as error:
            last = error
            if attempt < 2:
                await asyncio.sleep(0.4 * (attempt + 1))
    raise _network_error(what, last if last is not None else RuntimeError("unknown"))


async def fetch_usage(secret: str) -> dict[str, Any]:
    status, text = await _get(USAGE_URL, secret, "用量接口")
    if status == 401:
        raise UpstreamError("API Key 无效或已失效（HTTP 401）")
    if status == 403:
        raise UpstreamError("该 Key 没有 OpenCode Go 订阅（HTTP 403）")
    if status >= 400:
        raise UpstreamError("HTTP %d：%s" % (status, text[:160]))
    try:
        parsed = json.loads(text)
    except ValueError as error:
        raise UpstreamError("用量接口返回非 JSON：" + text[:120]) from error
    usage = parsed.get("usage") if isinstance(parsed, dict) and isinstance(parsed.get("usage"), dict) else parsed
    if not isinstance(usage, dict):
        raise UpstreamError("用量接口返回结构不符合预期")
    rolling = _pick_window(usage.get("rolling") or usage.get("fiveHour") or usage.get("5h") or usage.get("session"))
    weekly = _pick_window(usage.get("weekly") or usage.get("week"))
    monthly = _pick_window(usage.get("monthly") or usage.get("month"))
    if rolling is None and weekly is None and monthly is None:
        raise UpstreamError("用量接口没有可识别的窗口：" + text[:120])
    return {"rolling": rolling or {"percent": 0.0, "resetsAt": ""},
            "weekly": weekly or {"percent": 0.0, "resetsAt": ""},
            "monthly": monthly or {"percent": 0.0, "resetsAt": ""}}


def _amount(value: Any) -> str:
    if isinstance(value, (int, float)):
        return "%.2f" % float(value)
    if isinstance(value, str) and value.strip():
        return value.strip()[:24]
    return "0.00"
