<div align="center">

<img src="./assets/icon.png" width="76" height="76" alt="OpenCode Go Pool Icon" />

# OpenCode Go Pool — Kiro Crew App

**Hold a pool of OpenCode Go API keys, know whether to add a key and which key to use now, and switch Claude Code, Codex & Pi in one click.**

**管理多把 OpenCode Go API Key，一眼判断「要不要加 Key」与「现在用哪把」，点击任意行同步切换 Claude Code / Codex / Pi。**

[![Version](https://img.shields.io/badge/version-0.14.1-5b8cff?style=flat-square)](./app.json)
[![Kiro Crew](https://img.shields.io/badge/Kiro%20Crew-%E2%89%A5%200.13.0-3fb950?style=flat-square)](./app.json)
[![License](https://img.shields.io/badge/license-MIT-2a2b32?style=flat-square)](./app.json)
[![Sister Project](https://img.shields.io/badge/DSH%20Plugin-dsh--opencode--go--pool-6e56cf?style=flat-square)](https://github.com/lizepeng/dsh-opencode-go-pool)

[Screenshots](#screenshots--界面预览) · [How It Works](#two-questions-one-screen) · [PaceBar Legend](#reading-the-single-layered-pacebar) · [Install & Upgrade](#install--upgrade) · [Harnesses](#harnesses-synced) · [Storage & Safety](#storage--safety)

</div>

---

> **App ID note**: Repository name is `kirocrew-opencode-go-pool`; the app manifest keeps `"name": "opencode-go-keys"` and route `/apps/opencode-go-keys` so existing data under `~/.kiro/crew/apps/opencode-go-keys/` stays compatible across upgrades.

## Screenshots / 界面预览

### Desktop Overview（桌面端主界面）

Shows live **Claude Code / Codex / Pi** sync status, the **Monthly Pool** verdict card, and the key list sorted from most headroom to full (clicking `⋯` reveals the masked preview and delete action).

<p align="center">
  <img src="./docs/preview-desktop.png" alt="Kiro Crew App — Desktop Overview" width="760" />
</p>

### Alert State, Quick-Switch Banner & Mobile View（月池告急、一键切换与移动端适配）

When the monthly pool burns faster than time or the active key nears its cap (`≥ 85%`), the UI surfaces an actionable add-key verdict and a one-click switch banner. Rows stay compact and single-line on narrow mobile screens.

<p align="center">
  <img src="./docs/preview-states.png" alt="Kiro Crew App — Urgent Pool & Mobile View" width="760" />
</p>

---

## Two Questions, One Screen

### 1. Should I add another key?（要不要加 Key？）

Short windows (`5h` / `weekly`) recover quickly, while the **monthly cap** is the real bottleneck. The **Monthly Pool** card aggregates monthly quota used and monthly elapsed time across all keys:

```text
burn_ratio = sum(monthly_used) / sum(monthly_elapsed)
```

It projects runway in days against the earliest upcoming monthly refill and outputs a clear three-tier verdict:

| Tier | Verdict | When it triggers |
|---|---|---|
| 🟢 Healthy | `不用加 Key` | Monthly burn rate is on or below pace with comfortable runway |
| 🟡 Tight | `暂不用加（略紧）` | Burn ratio `≥ 1.08x` ahead of time, or `< 1.0` key left (> 1 day before next refill) |
| 🔴 Urgent | `建议加 N 把 Key` | Pool will run dry before next refill, burn ratio `≥ 1.25x` ahead of time, or `< 0.5` key left (`+ 添加 Key` automatically highlights as primary) |

### 2. Which key should I use now?（现在用哪把？）

- **Fullest window first**: A key is only as usable as its fullest window (`5h`, `周`, or `月`). The list automatically sorts **ascending by fullest-window usage**, keeping the freest key at the top and dimming exhausted (`100%`) keys at the bottom.
- **Quick-switch banner**: When the active key is `≥ 85%` full and another key is at least 20 percentage points freer, a one-click switch banner appears directly above the list.
- **One-click switch & inline rename**: Click anywhere on a row to switch all harnesses together; click a key's name to rename in place (`Enter` saves, `Esc` cancels); click `⋯` for masked preview and delete confirmation.

---

## Reading the Single Layered PaceBar

Every meter — both in the Monthly Pool card and on each key row — draws **quota used (colour)** and **elapsed time (translucent grey)** inside **one left-to-right bar** with the **shorter layer painted on top**:

<p align="center">
  <img src="./docs/pacebar-legend.png" alt="Single Layered PaceBar Legend" width="760" />
</p>

- **Grey peeking out on the right** → Time is ahead of quota usage (**headroom**).
- **Amber / red peeking out on the right** → Usage is outpacing elapsed time (**burning fast**).
- **Hover any row** → Full `5h` / `weekly` / `monthly` breakdown, elapsed percentages, pace projection, and exact reset timestamps.

---

## Install & Upgrade

### Fresh Install

```bash
git clone https://github.com/lizepeng/kirocrew-opencode-go-pool.git ~/apps/kirocrew-opencode-go-pool
kirocrew app install ~/apps/kirocrew-opencode-go-pool
kirocrew app enable opencode-go-keys
```

> [!NOTE]
> The first `enable` requires trusting third-party apps. Toggle it on in **Dashboard → Apps** (which prompts for trust), or allow it via CLI:
> ```bash
> kirocrew config set agent.apps_trusted '["opencode-go-keys"]'
> kirocrew config set agent.apps_trusted_local '["opencode-go-keys"]'
> kirocrew app enable opencode-go-keys
> ```

### Upgrade to Latest Version

```bash
cd ~/apps/kirocrew-opencode-go-pool && git pull --ff-only
kirocrew app update opencode-go-keys --source ~/apps/kirocrew-opencode-go-pool
```

*(If you previously installed from an older folder path, pointing `--source` to the new directory migrates the source cleanly while keeping all saved keys under `~/.kiro/crew/apps/opencode-go-keys/data/keys.json`.)*

---

## Harnesses Synced

Selecting a key atomically updates the OpenCode Go credential across all three external CLI harnesses (new sessions pick up the new key immediately; existing running sessions keep their startup key until restarted):

| Harness | Target file | What is updated |
|---|---|---|
| **Claude Code** | `~/.claude/settings.json` | `env.ANTHROPIC_AUTH_TOKEN` (base URL and other settings untouched) |
| **Codex** | `~/.codex/config.toml` | `[model_providers.opencode-go]` (`experimental_bearer_token`, `base_url`, `wire_api`). Only seeds `model` / `model_provider` when unset; preserves `model_reasoning_effort`, `model_catalog_json`, profiles, and MCP servers |
| **Pi** | `~/.pi/agent/auth.json` & `settings.json` | `opencode-go` API key credential (and `defaultProvider` / `defaultModel` only when unset) |

**Safety guarantees:**
- Every file is written atomically and backed up once beside the target as `*.ocgk-backup`.
- If a harness currently holds a non-OpenCode credential, it is **never overwritten** — the app reports that harness as failed and leaves its config untouched.
- Kiro Crew's own gateway vault (`DEEPSEEK_API_KEY`, `agent.deepseek_env`) is intentionally outside scope.

---

## Storage & Safety

| Item | Location / Details |
|---|---|
| Key store | `~/.kiro/crew/apps/opencode-go-keys/data/keys.json` (`0600` permissions) |
| Quota endpoint | `https://opencode.ai/zen/go/v1/usage` (polled on enable & every 5 min in the gateway; UI polls every 20s) |
| Auth gate | All write endpoints require Kiro Crew's `ctx.require_owner` check; browser UI only receives masked previews (`oc_****xxxx`) |
| DeepSeek balance | Deliberately excluded here — use the sibling DSH plugin if you also want DeepSeek account balance tracking |

---

## Architecture & Verification

Zero frontend build step — pure ES modules (`ui/index.mjs`, `ui/shared.mjs`) paired with an `aiohttp` Python backend (`backend/`):

```text
├── app.json              # Kiro Crew app manifest (route, permissions, hooks)
├── backend/
│   ├── hooks.py          # Gateway routes & startup/shutdown lifecycle
│   ├── runtime.py        # Background usage refresh & state snapshot
│   ├── harnesses.py      # Atomic Claude Code / Codex / Pi config sync
│   ├── store.py          # 0600 JSON key storage & secret masking
│   └── upstream.py       # OpenCode Go usage API client
└── ui/
    ├── index.mjs         # React page (MonthlyPoolCard, PaceBar, KeyRow, AddKey)
    └── shared.mjs        # API helper & calendar-aware window pace math
```

Quick syntax check:
```bash
python3 -m py_compile backend/*.py
node --check ui/index.mjs && node --check ui/shared.mjs
```

---

## Related Project

- **[dsh-opencode-go-pool](https://github.com/lizepeng/dsh-opencode-go-pool)** — The DeepSeek Harness (DSH) Web GUI plugin with the same Monthly Pool + single layered PaceBar design, plus a draggable 3-nested-ring floating widget and DeepSeek account balance card.

---

## Disclaimer / 免责与合规说明

- This is an independent community app and is not affiliated with OpenCode or Kiro.
- It only reads official quota endpoints and updates local harness configuration files on manual selection—no proxying, automatic rotation, credential sharing, or limit-bypass mechanism is included.
- Intended solely for managing legitimately held API keys across your own workspaces, teams, or projects. Users are solely responsible for complying with the [OpenCode Terms of Use](https://opencode.ai/legal/terms-of-service) and applicable provider agreements (including policies prohibiting the use of multiple accounts to circumvent usage limits).

*本项目为独立社区开源应用，与 OpenCode、Kiro 无官方关联，仅提供本地配额查看与手动切换本机工具配置功能（不含代理、自动轮询或绕限机制）。仅用于管理合法持有的多工作区 / 多项目 API Key，请自行遵守 [OpenCode 服务条款](https://opencode.ai/legal/terms-of-service) 及各服务商协议。*
