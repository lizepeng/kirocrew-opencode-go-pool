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

The page is built around two questions — *should I add another key?* and *which
key should I use right now?* — and switches the active key with a single click
anywhere on a row.

**Should I add another key?** The **Monthly Pool** card sits right above the key
list. It sums monthly quota used and monthly time elapsed across all keys
(`ratio = sum(monthly_used) / sum(monthly_elapsed)`) to estimate how many days
the pool will last at the current pace versus when the next key's monthly window
resets, giving a direct verdict (`不用加 Key` / `暂不用加（略紧）` / `建议加 X 把 Key`),
remaining capacity in keys (`月池剩 2.1 / 6 把`), and a single layered
left-to-right progress bar comparing pool monthly quota used against elapsed
time.

**Which key can I still use?** A key is only as usable as its *fullest* window
(`5h`, `周`, or `月`). The list is sorted **ascending by fullest-window usage**,
so the key with the most headroom is always at the top and exhausted keys dim at
the bottom. When the active key is nearly full (`≥ 85%`) and a much freer key is
available, a one-click switch banner appears above the list.

**Quota progress vs. time progress (single layered left-to-right bar):** Every
meter — both in the Monthly Pool card and on each key row — draws the coloured
used share and the translucent elapsed-time share in **one left-to-right bar**
with the shorter layer painted on top (the same visual logic as `NestedRings`).
Whichever layer peeks out on the right immediately tells the pace: pale grey
exposed on the right means time is ahead (headroom), while colour exposed on the
right means usage is outpacing time. Full three-window breakdowns and reset
timestamps remain in each row's tooltip.

- **Harness card** — one line per harness: `Claude Code <key>`, `Codex <key>`,
  `Pi <key>`. Each names the key that harness really holds (no secret shown). A
  red `未同步` badge appears only when a harness holds a different key from the
  app's selection; `未配置` means the harness has no OpenCode Go key yet.
- **Key rows** — clean non-wrapping rows on both desktop and mobile: on the left,
  key name + `使用中` badge and a concise reset line (e.g. `周已满 · 2h 后重置 · 月已用 50%`
  or `月 · 明天 10:50 重置`); on the right, the headline usage (`已用 8%` / `已满`),
  the single layered quota/time bar, and `⋯` (which reveals the masked key
  preview and one-step delete confirmation).
- **Click anywhere on a row** to switch to that key; the app selection and the
  credential of every harness (Claude Code, Codex, Pi) change together — the next
  session each CLI starts spends the new key.
- **Click the name** to rename in place (Enter saves, Escape cancels).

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
