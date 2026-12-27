# OpenCode Go Keys — Kiro Crew app

A Kiro Crew app that holds several **OpenCode Go** API keys, shows each key's
5-hour / weekly / monthly quota with a time-progress pace reading, and switches the
key **Claude Code, Codex and Pi** are spending with one click on the row. (The DSH plugin of the
same name still shows the DeepSeek balance; this app deliberately does not — its
only job is the OpenCode Go keys.)

## Install

```bash
kirocrew app install /path/to/kirocrew-opencode-go-keys
kirocrew app enable opencode-go-keys
```

The first enable is refused by the gateway's execution policy for third-party
apps. Either toggle it on in **Dashboard → Apps** (which asks for trust), or trust
just this app from the command line:

```bash
kirocrew config set agent.apps_trusted '[... existing names ..., "opencode-go-keys"]'
kirocrew config set agent.apps_trusted_local '["opencode-go-keys"]'
kirocrew app enable opencode-go-keys
```

## What it does

- **Keys**: add / rename / remove / pick the active key. Keys live only in this
  app's data dir (`~/.kiro/crew/apps/opencode-go-keys/data/keys.json`, mode 0600)
  because the usage endpoint authenticates with them.
- **Quota**: per key, the three windows from `https://opencode.ai/zen/go/v1/usage`
  (`rolling` 5h, `weekly`, `monthly`, each with `percent` + `resetsAt`). The page
  turns them into one headline number — the fullest window — and shows the monthly
  window separately as the long-run budget (see below).

- **Harnesses**: selecting a key rewrites the credential store of every harness,
  so whichever backend Kiro Crew runs (Claude Code, Codex or Pi) spends the newly
  selected key:
  - **Claude Code** — `~/.claude/settings.json` → `env.ANTHROPIC_AUTH_TOKEN`
    (the base URL is left alone);
  - **Codex** — `~/.codex/config.toml`: a managed `[model_providers.opencode-go]`
    table (`experimental_bearer_token`, `base_url = https://opencode.ai/inference/go/openai/v1`,
    `wire_api = "responses"`). `model` / `model_provider` are only *seeded* when
    the file has none; every other top-level setting — the chosen model,
    `model_provider`, `model_reasoning_effort`, `model_auto_compact_token_limit`,
    `model_catalog_json`, profiles, MCP servers — is left exactly as the operator
    or Codex wrote it. A key switch changes only the token line;
  - **Pi** — `~/.pi/agent/auth.json` → the `opencode-go` API key credential (Pi's
    built-in provider), and `defaultProvider` / `defaultModel` in `settings.json`
    when they were unset.
  Each target is written atomically with one original saved beside it as
  `*.ocgk-backup`; a store that already holds a non-OpenCode credential is never
  overwritten — the switch reports that harness as failed and leaves its file
  alone. CLIs read their config at start, so a session already running keeps the
  old key until restarted.
- **DeepSeek balance** is deliberately not here — the app only manages OpenCode Go
  keys, quotas and harness switching.
- **Refresh**: on enable and every 5 minutes in the gateway process; the page
  also has a refresh button and polls every 20 seconds.

## Using it

The page answers one question — *which key has room left?* — and makes switching it
a single click anywhere on the row.

**Which key can I still use?** A key is only as usable as its *fullest* window: the
5-hour, weekly and monthly quotas are three separate limits, so whichever of the
three has the highest used percentage is the one that will stop you. Each key row
therefore shows just that number — the window label and its used percentage, with a
small bar and a colour (green < 70, amber 70–90, red ≥ 90) — and the list is sorted
**ascending by it**: the top row is the key with the most headroom, the bottom row
is closest to running out.

**Should I add another key?** That is a monthly-budget question, so the monthly
limit is exposed separately: a row whose bottleneck is the weekly limit (say `周 93%`)
also carries a smaller `月 46%` reading on its right — when no `月` reading is shown,
the monthly quota *is* the fullest window and the big number is already it. Under
the list a one-line total sums the monthly budget across all keys: remaining points
(`剩 62 / 300 点`), how much is used, and which key's monthly quota refills first.
The full three-window breakdown with reset times is in the row's tooltip.

**Is quota being used faster than time is passing?** Each bar carries a thin white
tick at that window's elapsed share, and under the fullest-window number a small
line reads e.g. `已过 94% · 正常` — time progress (`已过 x%`) plus the pace verdict
(`偏快` / `正常` / `偏慢` / `刚开始`; the tooltip has the projection, e.g.
`偏快 · 会提前用满` or `正常 · 预计 95`). The monthly reading's bar carries the same
tick; its tooltip shows elapsed% and reset time, and the row tooltip lists elapsed
time + reset time for all three windows.

- **Top card** — one line per harness: `Claude Code <key>`, `Codex <key>`,
  `Pi <key>`. Each names the key that harness really holds (no secret shown),
  styled exactly like the key names below. A red `未同步` badge appears only when a
  harness holds a different key from the app's selection; `未配置` means the harness
  has no OpenCode Go key yet (click any key row to write one). If Codex's
  `model_provider` was changed away from `opencode-go`, its row says so and the
  plugin leaves that choice alone.
- **Key rows**, one line each: a fixed-width name column, the masked secret, a
  `使用中` badge on the active key, then the fullest-window reading (`周 90%` = the
  weekly quota is the one most used, at 90%) with a 3px bar (fill = used, white
  tick = time progress) and a small line `已过 94% · 正常` (elapsed share + pace
  verdict), a smaller `月 46%` (with its own time tick) when the monthly quota is
  not the bottleneck, and `⋯`.
- **Click anywhere on a row** to switch to that key; the app selection and the
  credential of every harness (Claude Code, Codex, Pi) change together — the next
  session each CLI starts spends the new key. There is no separate switch button,
  so the columns stay aligned. Rows are ordered by the fullest-window number, so
  switching to the top row is always the safe pick.
- **Click the name** to rename in place (Enter saves, Escape cancels); `⋯` holds
  delete, one confirmation step.
- Under 560px the row folds to two lines if needed, so the same page works on a
  phone.

## What it does *not* touch

Model and reasoning effort are left alone in every harness — in Kiro Crew they are
chosen per session. For Codex the plugin only manages its provider under
`[model_providers.opencode-go]`: it seeds `model = "deepseek-v4.1-flash"` and
`model_provider = "opencode-go"` in a `config.toml` that has none, then never
overrides them again — a chosen model, reasoning effort (`model_reasoning_effort`),
compaction limit, or `model_catalog_json` (e.g. the 1M-context DeepSeek catalog)
survive every key switch untouched. For terminal runs set effort yourself:
`claude --effort …`, `pi --thinking …`, or `codex -c model_reasoning_effort=…`.

The app does not touch Kiro Crew's gateway config or vault, so the Kiro CLI / ACP
sessions that authenticate from the vault (`DEEPSEEK_API_KEY`, `agent.deepseek_env`)
are outside its scope; it manages the three external harnesses listed above.

## Limits

- The active key is the app's own selection recorded in its data file; it is pushed
  to the harness credential stores on every switch.
- The app runs inside the gateway process; its backend uses `aiohttp` and the
  host's `ctx.require_owner` gate for writes.
