/**
 * OpenCode Go Keys — the Kiro Crew app page.
 *
 * A hand-written ES module (no build step): the dashboard import map supplies
 * `react`, and this default export is the page component the AppHost mounts.
 * Everything the page shows comes from this app's own routes under
 * `/api/apps/opencode-go-keys`.
 *
 * Two questions drive the layout:
 *   1. Should I add another key?  — answered by the top Monthly Pool card,
 *      which compares total monthly quota used against total monthly time
 *      elapsed across all keys in a single layered left-to-right bar.
 *   2. Which key should I use now? — answered by the key list sorted from most
 *      headroom to full, where each row renders its fullest window's used
 *      share and elapsed time in the same single layered bar (shorter on top).
 */
import * as React from 'react'
import {
  h, call, paceOf, paceLabel, fmtStamp, clamp, POLL_MS,
} from './shared.mjs'

// ── styling ─────────────────────────────────────────────────────────────────
const CSS = `
.ockg-page{box-sizing:border-box;display:flex;flex-direction:column;gap:10px;width:100%;max-width:720px;padding:18px 20px 28px;margin:0 auto;color:var(--dsw-alias-label-primary,inherit);font-family:inherit}
.ockg-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ockg-title{font-size:16px;line-height:22px;font-weight:600;margin:0}
.ockg-hint{margin:0;font-size:11.5px;line-height:16px;opacity:.62}
.ockg-links{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11.5px;opacity:.65}
.ockg-links a{color:inherit;text-decoration:underline;text-underline-offset:2px;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent)}
.ockg-links a:hover{opacity:1;text-decoration-color:currentColor}
.ockg-links .ockg-sep{opacity:.35}
.ockg-spacer{flex:1 1 auto}
.ockg-card{box-sizing:border-box;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#202127)}
.ockg-card[data-tone="danger"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f85149) 45%,var(--dsw-alias-border-l1,#34353c));background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f85149) 6%,var(--dsw-alias-bg-layer-1,#202127))}
.ockg-card[data-tone="warn"]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d29922) 38%,var(--dsw-alias-border-l1,#34353c))}
.ockg-btn{height:26px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2,#43444c);border-radius:7px;background:var(--dsw-alias-bg-layer-2,#2a2b32);color:inherit;font-family:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap}
.ockg-btn:hover:not(:disabled){border-color:var(--dsw-alias-label-secondary,#a2a4ad)}
.ockg-btn:disabled{opacity:.45;cursor:default}
.ockg-btn[data-kind="primary"]{background:var(--dsw-alias-brand-primary,#5b8cff);border-color:transparent;color:#fff}
.ockg-btn[data-kind="ghost"]{background:transparent;border-color:transparent;padding:0 6px;opacity:.7}
.ockg-btn[data-kind="ghost"]:hover{opacity:1}
.ockg-btn[data-kind="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;font-size:10.5px;line-height:1;background:var(--dsw-alias-bg-layer-2,#2a2b32);opacity:.85;white-space:nowrap;flex:0 0 auto}
.ockg-badge[data-tone="active"]{color:var(--dsw-alias-state-success-primary,#3fb950);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#3fb950) 16%,transparent);opacity:1}
.ockg-badge[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f85149) 14%,transparent);opacity:1}
.ockg-mask{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;opacity:.6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ockg-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:26px}
.ockg-strong{font-size:12.5px;line-height:17px;font-weight:600}
.ockg-harness{display:flex;align-items:center;gap:8px;min-height:22px;flex-wrap:wrap}
.ockg-harness+.ockg-harness{margin-top:2px}
.ockg-harness-name{flex:0 0 92px;font-size:12.5px;line-height:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Monthly pool decision card */
.ockg-pool-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ockg-pool-verdict{display:inline-flex;align-items:center;gap:7px;font-size:13.5px;line-height:18px;font-weight:600}
.ockg-dot{display:inline-block;width:7px;height:7px;border-radius:999px;flex:0 0 auto;background:var(--dsw-alias-state-idle-primary,#70727a)}
.ockg-dot[data-tone="ok"]{background:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-dot[data-tone="danger"]{background:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-pool-verdict[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-pool-verdict[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-pool-verdict[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-pool-cap{font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary,#a2a4ad);font-variant-numeric:tabular-nums;white-space:nowrap}
.ockg-pool-cap b{color:var(--dsw-alias-label-primary,inherit);font-weight:600}
.ockg-pool-sub{margin:6px 0 0;font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary,#a2a4ad)}

/* Single layered L->R progress bar (shorter painted on top, matching NestedRings) */
.ockg-bar{position:relative;display:block;width:100%;height:6px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#a2a4ad) 16%,transparent);overflow:hidden}
.ockg-bar[data-size="lg"]{height:7px;margin-top:8px}
.ockg-bar-layer{position:absolute;left:0;top:0;bottom:0;border-radius:999px;transition:width .25s ease}
.ockg-bar-layer[data-role="used"]{background:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-bar-layer[data-role="used"][data-tone="warn"]{background:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-bar-layer[data-role="used"][data-tone="danger"]{background:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-bar-layer[data-role="used"][data-tone="idle"]{background:var(--dsw-alias-state-idle-primary,#70727a)}
.ockg-bar-layer[data-role="time"]{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 28%,transparent)}
.ockg-bar-layer[data-role="time"][data-over="1"]{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 42%,transparent)}

/* Quick switch recommendation bar */
.ockg-suggest{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary,#5b8cff) 35%,var(--dsw-alias-border-l1,#34353c));border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-brand-primary,#5b8cff) 8%,var(--dsw-alias-bg-layer-1,#202127));font-size:12px;line-height:16px}
.ockg-suggest-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Key list rows: never wrap randomly; menu expands cleanly underneath */
.ockg-rows{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#202127);overflow:hidden}
.ockg-key{display:flex;flex-direction:column;cursor:pointer}
.ockg-key+.ockg-key{border-top:1px solid color-mix(in srgb,var(--dsw-alias-border-l1,#34353c) 55%,transparent)}
.ockg-key:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 4%,transparent)}
.ockg-key[data-active="1"]{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#3fb950) 7%,transparent);box-shadow:inset 3px 0 0 var(--dsw-alias-state-success-primary,#3fb950);cursor:default}
.ockg-key[data-dead="1"] .ockg-key-main{opacity:.52}
.ockg-key-main{display:flex;align-items:center;gap:10px;padding:8px 10px;flex-wrap:nowrap;min-width:0}
.ockg-key-id{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.ockg-key-head{display:flex;align-items:center;gap:6px;min-width:0}
.ockg-key-name{box-sizing:border-box;max-width:100%;font-size:13px;line-height:18px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:4px;padding:0 2px;margin-left:-2px}
.ockg-key-name:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 8%,transparent)}
.ockg-rename{box-sizing:border-box;width:100%;max-width:160px;height:22px;padding:0 4px;border:1px solid var(--dsw-alias-brand-primary,#5b8cff);border-radius:4px;background:var(--dsw-alias-bg-base,#17181b);color:inherit;font-family:inherit;font-size:12.5px;font-weight:600}
.ockg-key-sub{font-size:11.5px;line-height:15px;color:var(--dsw-alias-label-secondary,#a2a4ad);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ockg-key-right{flex:0 0 auto;display:flex;align-items:center;gap:6px}
.ockg-meter{width:92px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex:0 0 auto}
.ockg-meter-val{font-size:13px;line-height:15px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.ockg-meter-val[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-meter-val[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-meter-val[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-meter-val[data-tone="idle"]{opacity:.55}
.ockg-actions{flex:0 0 auto}
.ockg-edit{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-top:1px dashed color-mix(in srgb,var(--dsw-alias-border-l1,#34353c) 70%,transparent)}
.ockg-input{box-sizing:border-box;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:6px;background:var(--dsw-alias-bg-base,#17181b);color:inherit;font-family:inherit;font-size:12px;min-width:0}
.ockg-msg{margin:0;font-size:11.5px;line-height:16px}
.ockg-msg[data-tone="error"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-msg[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
@media (max-width:560px){
  .ockg-page{padding:14px 14px 24px;gap:8px}
  .ockg-key-main{gap:8px;padding:8px 9px}
  .ockg-meter{width:84px}
}
`

function useStyles() {
  React.useEffect(() => {
    const id = 'ockg-kirocrew-styles'
    if (document.getElementById(id) !== null) return undefined
    const tag = document.createElement('style')
    tag.id = id
    tag.textContent = CSS
    document.head.appendChild(tag)
    return () => {
      if (tag.parentNode !== null) tag.parentNode.removeChild(tag)
    }
  }, [])
}

// ── window & time helpers ───────────────────────────────────────────────────
const WINDOW_KINDS = ['rolling', 'weekly', 'monthly']
const WINDOW_LABELS = { rolling: '5h', weekly: '周', monthly: '月' }
const DAY_MS = 86400_000

function usedPercents(entry) {
  const usage = entry.usage || {}
  const values = []
  for (const kind of WINDOW_KINDS) {
    const window = usage[kind]
    if (window && typeof window.percent === 'number' && Number.isFinite(window.percent)) values.push(window.percent)
  }
  return values
}

function worstWindow(entry) {
  const usage = entry.usage || {}
  let worst = null
  for (const kind of WINDOW_KINDS) {
    const window = usage[kind]
    if (window && typeof window.percent === 'number' && Number.isFinite(window.percent)) {
      if (worst === null || window.percent > worst.percent) {
        worst = { kind, label: WINDOW_LABELS[kind], percent: window.percent, resetsAt: window.resetsAt || '' }
      }
    }
  }
  return worst
}

// Color reflects BOTH how full the quota is AND whether usage is ahead of time.
function meterTone(used, elapsed) {
  if (typeof used !== 'number' || !Number.isFinite(used)) return 'idle'
  if (used >= 100) return 'danger'
  if (used >= 90) return (elapsed !== null && used <= elapsed) ? 'warn' : 'danger'
  if (used >= 70) return (elapsed !== null && used <= elapsed - 10) ? 'ok' : 'warn'
  if (elapsed !== null && elapsed >= 5 && used > elapsed + 15) return 'warn'
  return 'ok'
}

// Human-friendly relative countdown for a reset timestamp.
function fmtCountdown(iso, nowMs) {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return ''
  const diff = at - nowMs
  if (diff <= 60_000) return '即将重置'
  const mins = Math.round(diff / 60_000)
  if (mins < 60) return mins + 'm 后重置'
  const hours = diff / 3600_000
  if (hours < 12) return Math.round(hours) + 'h 后重置'
  const nowDate = new Date(nowMs)
  const target = new Date(at)
  const pad = (n) => String(n).padStart(2, '0')
  const hhmm = pad(target.getHours()) + ':' + pad(target.getMinutes())
  const startToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime()
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime()
  const dayDiff = Math.round((startTarget - startToday) / DAY_MS)
  if (dayDiff === 0) return '今天 ' + hhmm + ' 重置'
  if (dayDiff === 1) return '明天 ' + hhmm + ' 重置'
  if (dayDiff === 2) return '后天 ' + hhmm + ' 重置'
  return Math.max(1, Math.round(diff / DAY_MS)) + ' 天后重置'
}

// A key is only as usable as its fullest window: compare the descending list
// of used percents, smallest first. Keys without any reading sort last.
function compareEntries(a, b) {
  const pa = usedPercents(a).sort((x, y) => y - x)
  const pb = usedPercents(b).sort((x, y) => y - x)
  if (pa.length === 0 && pb.length === 0) return 0
  if (pa.length === 0) return 1
  if (pb.length === 0) return -1
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = i < pa.length ? pa[i] : -1
    const y = i < pb.length ? pb[i] : -1
    if (x !== y) return x - y
  }
  return 0
}

function orderedKeys(keys) {
  return keys
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => compareEntries(a.entry, b.entry) || a.index - b.index)
    .map((item) => item.entry)
}

// Monthly pool health: combines total remaining monthly capacity with total
// monthly elapsed time across all keys to answer "should I add another key?".
function monthlyPool(keys, nowMs) {
  let usedKeys = 0
  let count = 0
  let missing = 0
  let elapsedCycles = 0
  let elapsedCount = 0
  let earliest = null
  for (const entry of keys) {
    const month = (entry.usage || {}).monthly
    if (month && typeof month.percent === 'number' && Number.isFinite(month.percent)) {
      usedKeys += clamp(month.percent, 0, 100) / 100
      count += 1
      const pace = paceOf('monthly', month, nowMs)
      if (pace !== null && pace.elapsed !== null) {
        elapsedCycles += clamp(pace.elapsed, 0, 100) / 100
        elapsedCount += 1
      }
      const at = typeof month.resetsAt === 'string' ? Date.parse(month.resetsAt) : NaN
      if (Number.isFinite(at) && (earliest === null || at < earliest.at)) {
        earliest = { at, iso: month.resetsAt, label: entry.label || entry.id, daysLeft: Math.max(0, (at - nowMs) / DAY_MS) }
      }
    } else {
      missing += 1
    }
  }
  if (count === 0) return null
  const remKeys = Math.max(0, count - usedKeys)
  const usedPct = clamp((usedKeys / count) * 100, 0, 100)
  const elapsedPct = elapsedCount > 0 ? clamp((elapsedCycles / elapsedCount) * 100, 0, 100) : null
  const ratio = elapsedCycles >= 0.25 ? usedKeys / elapsedCycles : null
  const dailyBurn = ratio !== null ? (count * ratio) / 30 : null
  const daysLeft = dailyBurn !== null && dailyBurn > 0.001 ? remKeys / dailyBurn : null
  const extraNeeded = ratio !== null ? Math.max(1, Math.ceil(count * ratio) - count) : 1

  let tone = 'ok'
  let headline = '不用加 Key'
  const runsOutBeforeRefill = daysLeft !== null && earliest !== null && daysLeft < earliest.daysLeft
  const aheadOfTime = elapsedPct !== null && usedPct > elapsedPct
  if (runsOutBeforeRefill || (ratio !== null && ratio >= 1.25 && aheadOfTime) || (remKeys < 0.5 && (earliest === null || earliest.daysLeft > 1))) {
    tone = 'danger'
    headline = ratio !== null && ratio > 1 ? '建议加 ' + extraNeeded + ' 把 Key' : '建议加 Key'
  } else if ((ratio !== null && ratio >= 1.08 && aheadOfTime) || (remKeys < 1.0 && (earliest === null || earliest.daysLeft > 1))) {
    tone = 'warn'
    headline = '暂不用加（略紧）'
  }

  return {
    count,
    remKeys,
    usedKeys,
    usedPct,
    elapsedPct,
    ratio,
    daysLeft,
    earliest,
    missing,
    tone,
    headline,
  }
}

// ── single layered L->R bar (shorter painted on top, matching NestedRings) ──
function PaceBar(props) {
  const used = clamp(props.used, 0, 100)
  const hasTime = props.elapsed !== null && props.elapsed !== undefined
  const elapsed = hasTime ? clamp(props.elapsed, 0, 100) : null
  const usedAhead = elapsed !== null && used > elapsed
  const usedLayer = h('i', {
    key: 'used',
    className: 'ockg-bar-layer',
    'data-role': 'used',
    'data-tone': props.tone || 'ok',
    style: { width: used + '%' },
  })
  const timeLayer = elapsed === null
    ? null
    : h('i', {
      key: 'time',
      className: 'ockg-bar-layer',
      'data-role': 'time',
      'data-over': usedAhead ? '1' : '0',
      style: { width: elapsed + '%' },
    })
  const layers = usedAhead ? [usedLayer, timeLayer] : [timeLayer, usedLayer]
  return h('div', {
    className: 'ockg-bar',
    'data-size': props.size || 'sm',
    title: props.title || '',
  }, layers)
}

// ── what each harness is spending right now ─────────────────────────────────
const HARNESS_ROWS = ['claude', 'codex', 'pi']

function SummaryCard(props) {
  const data = props.data || {}
  const harnesses = data.harnesses || {}
  return h('div', { className: 'ockg-card' }, [
    HARNESS_ROWS.map((harnessId) => {
      const item = harnesses[harnessId] || { name: harnessId, keyLabel: '', error: '' }
      const label = item.keyLabel || ''
      const drift = label !== '' && item.matchesActive !== true
      return h('div', {
        className: 'ockg-harness',
        key: harnessId,
        title: item.path ? item.path + (item.error ? ' · ' + item.error : '') : (item.error || ''),
      }, [
        h('span', { className: 'ockg-harness-name', key: 'name' }, item.name || harnessId),
        label
          ? h('span', { className: 'ockg-strong', key: 'key' }, label)
          : h('span', { className: 'ockg-hint', key: 'key', style: { marginTop: 0 } }, '未配置'),
        drift ? h('span', { className: 'ockg-badge', key: 'badge', 'data-tone': 'danger' }, '未同步') : null,
        item.error
          ? h('span', { className: 'ockg-msg', key: 'err', 'data-tone': 'error' }, item.error)
          : null,
      ])
    }),
    props.notice !== null
      ? h('p', { key: 'notice', className: 'ockg-msg', 'data-tone': props.notice.tone, style: { marginTop: 6 } }, props.notice.text)
      : null,
  ])
}

// ── top decision card: should I add another key? ────────────────────────────
function MonthlyPoolCard(props) {
  const pool = props.pool
  if (pool === null) return null
  const now = props.now
  const subParts = []
  if (pool.daysLeft !== null) {
    const daysText = pool.daysLeft >= 30
      ? '30+ 天'
      : (pool.daysLeft < 1 ? '不足 1 天' : '约 ' + Math.round(pool.daysLeft) + ' 天')
    subParts.push('按当前速度可撑 ' + daysText)
  }
  if (pool.earliest !== null) {
    const cd = fmtCountdown(pool.earliest.iso, now)
    const when = cd ? cd.replace(/重置$/, '') : fmtStamp(pool.earliest.iso)
    subParts.push('下次回血 ' + when + '（' + pool.earliest.label + '）')
  }
  if (pool.missing > 0) {
    subParts.push(String(pool.missing) + ' 把暂无月用量')
  }
  const barTitle = '全池月已用 ' + Math.round(pool.usedPct) + '%'
    + (pool.elapsedPct !== null ? ' · 已过月时间 ' + Math.round(pool.elapsedPct) + '%' : '')
    + (pool.ratio !== null ? ' · 消耗速率 ' + pool.ratio.toFixed(2) + 'x' : '')
  return h('div', { className: 'ockg-card', 'data-tone': pool.tone }, [
    h('div', { className: 'ockg-pool-head', key: 'head' }, [
      h('span', { className: 'ockg-pool-verdict', key: 'v', 'data-tone': pool.tone }, [
        h('span', { className: 'ockg-dot', key: 'd', 'data-tone': pool.tone }),
        pool.headline,
      ]),
      h('span', { className: 'ockg-pool-cap', key: 'c' }, [
        '月池剩 ',
        h('b', { key: 'n' }, pool.remKeys.toFixed(1)),
        ' / ' + String(pool.count) + ' 把',
      ]),
    ]),
    h(PaceBar, {
      key: 'bars',
      size: 'lg',
      used: pool.usedPct,
      elapsed: pool.elapsedPct,
      tone: pool.tone,
      title: barTitle,
    }),
    subParts.length > 0
      ? h('p', { className: 'ockg-pool-sub', key: 'sub' }, subParts.join(' · '))
      : null,
  ])
}

// ── one key row: name + reset info on left, used% + dual L->R bars on right ─
function KeyRow(props) {
  const entry = props.entry
  const [renaming, setRenaming] = React.useState(false)
  const [label, setLabel] = React.useState(entry.label || '')
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [menu, setMenu] = React.useState(false)
  React.useEffect(() => { setLabel(entry.label || '') }, [entry.label])
  const worst = worstWindow(entry)
  const usage = entry.usage || {}
  const now = typeof props.now === 'number' ? props.now : Date.now()
  const breakdown = WINDOW_KINDS.map((kind) => {
    const window = usage[kind]
    const percent = window && typeof window.percent === 'number' ? Math.round(window.percent) + '%' : '--'
    const reset = window && typeof window.resetsAt === 'string' ? fmtStamp(window.resetsAt) : ''
    const pace = paceOf(kind, window, now)
    const elapsed = pace !== null && pace.elapsed !== null ? '已过 ' + Math.round(pace.elapsed) + '%' : ''
    const bits = [elapsed, reset ? reset + ' 重置' : ''].filter((part) => part !== '')
    return WINDOW_LABELS[kind] + ' ' + percent + (bits.length > 0 ? '（' + bits.join(' · ') + '）' : '')
  }).join(' · ')

  const worstPace = worst === null ? null : paceOf(worst.kind, usage[worst.kind], now)
  const worstElapsed = worstPace !== null && worstPace.elapsed !== null ? worstPace.elapsed : null
  const worstPaceLabel = worstPace === null ? null : paceLabel(worstPace)
  const dead = worst !== null && worst.percent >= 100
  const tone = worst === null ? 'idle' : meterTone(worst.percent, worstElapsed)

  const monthly = usage.monthly
  const monthlyPercent = monthly && typeof monthly.percent === 'number' && Number.isFinite(monthly.percent) ? monthly.percent : null

  let subText = ''
  if (worst !== null) {
    const cd = fmtCountdown(worst.resetsAt, now)
    const head = worst.label + (dead ? '已满' : '')
    const parts = [head, cd].filter((part) => part !== '')
    if (worst.kind !== 'monthly' && monthlyPercent !== null) {
      parts.push('月已用 ' + Math.round(monthlyPercent) + '%')
    }
    subText = parts.join(' · ')
  } else if (entry.usageError) {
    subText = entry.usageError
  }

  const commit = () => {
    setRenaming(false)
    const next = label.trim()
    if (next !== '' && next !== (entry.label || '')) props.onRename(entry.id, next)
  }

  const meterTitle = (worst === null ? '还没有用量数据'
    : '最满限额：' + worst.label + '已用 ' + Math.round(worst.percent) + '%'
      + (worstElapsed === null ? '' : ' · 已过时间 ' + Math.round(worstElapsed) + '%')
      + (worstPaceLabel !== null && worstPaceLabel.text !== '' ? ' · ' + worstPaceLabel.text : ''))
    + ' · 三个限额：' + breakdown

  return h('div', {
    className: 'ockg-key',
    'data-active': entry.active ? '1' : '0',
    'data-dead': dead ? '1' : '0',
    onClick: () => { if (menu || renaming) return; if (!entry.active) props.onUse(entry.id) },
    title: entry.active ? '正在使用' : '点击切换到这把 Key',
    onKeyDown: (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && !menu && !renaming && !entry.active) {
        event.preventDefault()
        props.onUse(entry.id)
      }
    },
    role: 'button',
    tabIndex: entry.active ? -1 : 0,
  }, [
    h('div', { className: 'ockg-key-main', key: 'main' }, [
      h('div', { className: 'ockg-key-id', key: 'id' }, [
        h('div', { className: 'ockg-key-head', key: 'head' }, [
          renaming
            ? h('input', {
              key: 'input',
              className: 'ockg-rename', value: label, autoFocus: true,
              onClick: (event) => event.stopPropagation(),
              onChange: (event) => setLabel(event.target.value),
              onBlur: commit,
              onKeyDown: (event) => {
                event.stopPropagation()
                if (event.key === 'Enter') commit()
                if (event.key === 'Escape') { setLabel(entry.label || ''); setRenaming(false) }
              },
            })
            : h('span', {
              key: 'name',
              className: 'ockg-key-name',
              title: '点一下改名' + (entry.masked ? ' · ' + entry.masked : ''),
              onClick: (event) => { event.stopPropagation(); setRenaming(true) },
            }, entry.label || entry.id),
          entry.active ? h('span', { key: 'active', className: 'ockg-badge', 'data-tone': 'active' }, '使用中') : null,
          entry.usageError ? h('span', { key: 'err', className: 'ockg-badge', 'data-tone': 'danger', title: entry.usageError }, '无用量') : null,
        ]),
        subText !== ''
          ? h('span', { className: 'ockg-key-sub', key: 'sub', title: breakdown }, subText)
          : null,
      ]),
      h('div', { className: 'ockg-key-right', key: 'right' }, [
        h('div', { className: 'ockg-meter', key: 'meter', title: meterTitle }, worst === null
          ? h('span', { className: 'ockg-meter-val', 'data-tone': 'idle' }, '--')
          : [
            h('span', { className: 'ockg-meter-val', key: 'val', 'data-tone': tone },
              dead ? '已满' : '已用 ' + Math.round(worst.percent) + '%'),
            h(PaceBar, {
              key: 'bars',
              used: worst.percent,
              elapsed: worstElapsed,
              tone,
            }),
          ]),
        h('span', { className: 'ockg-actions', key: 'actions' },
          h('button', {
            type: 'button', className: 'ockg-btn', 'data-kind': 'ghost', disabled: props.busy,
            title: '更多 / 删除', onClick: (event) => { event.stopPropagation(); setMenu(!menu); setConfirmDelete(false) },
          }, '⋯')),
      ]),
    ]),
    menu
      ? h('div', { className: 'ockg-edit', key: 'menu', onClick: (event) => event.stopPropagation() }, [
        entry.masked ? h('span', { key: 'mask', className: 'ockg-mask' }, entry.masked) : null,
        h('span', { key: 'sp', className: 'ockg-spacer' }),
        confirmDelete
          ? [
            h('span', { key: 'q', className: 'ockg-hint' }, '删除「' + (entry.label || entry.id) + '」？'),
            h('button', { key: 'yes', type: 'button', className: 'ockg-btn', 'data-kind': 'danger', disabled: props.busy, onClick: () => { setMenu(false); props.onRemove(entry.id) } }, '确认删除'),
          ]
          : h('button', { key: 'del', type: 'button', className: 'ockg-btn', 'data-kind': 'danger', disabled: props.busy, onClick: () => setConfirmDelete(true) }, '删除'),
      ])
      : null,
  ])
}

// ── add one key, folded away until asked for ────────────────────────────────
function AddKey(props) {
  const [open, setOpen] = React.useState(false)
  const [label, setLabel] = React.useState('')
  const [secret, setSecret] = React.useState('')
  const [reveal, setReveal] = React.useState(false)
  if (!open) {
    return h('div', { key: 'add' }, h('button', {
      type: 'button', className: 'ockg-btn',
      'data-kind': props.emphasize ? 'primary' : undefined,
      disabled: props.busy, onClick: () => setOpen(true),
    }, '＋ 添加 Key'))
  }
  return h('div', { className: 'ockg-card' }, [
    h('div', { className: 'ockg-line', key: 'head' }, [
      h('span', { className: 'ockg-strong', key: 'title' }, '添加 Key'),
      h('span', { className: 'ockg-spacer' }),
      h('button', {
        key: 'hide', type: 'button', className: 'ockg-btn', 'data-kind': 'ghost',
        onClick: () => { setOpen(false); setLabel(''); setSecret('') },
      }, '收起'),
    ]),
    h('div', { className: 'ockg-edit', key: 'inputs', style: { borderTop: 'none', padding: '6px 0 0' } }, [
      h('input', {
        key: 'label', className: 'ockg-input', style: { flex: '1 1 120px' },
        placeholder: '名字（可选）', value: label, onChange: (event) => setLabel(event.target.value),
      }),
      h('input', {
        key: 'secret', className: 'ockg-input', style: { flex: '2 1 220px' },
        type: reveal ? 'text' : 'password', placeholder: 'oc_... OpenCode Go API Key',
        value: secret, onChange: (event) => setSecret(event.target.value),
      }),
      h('button', { key: 'show', type: 'button', className: 'ockg-btn', 'data-kind': 'ghost', onClick: () => setReveal(!reveal) }, reveal ? '隐藏' : '显示'),
      h('button', {
        key: 'add', type: 'button', className: 'ockg-btn', 'data-kind': 'primary',
        disabled: props.busy || secret.trim() === '',
        onClick: () => { props.onAdd(label, secret); setLabel(''); setSecret('') },
      }, '添加'),
    ]),
  ])
}

// ── the page ────────────────────────────────────────────────────────────────
function OpenCodeGoKeysPage() {
  useStyles()
  const [snapshot, setSnapshot] = React.useState({ status: 'loading', data: null, error: '' })
  const [now, setNow] = React.useState(Date.now())
  const [pending, setPending] = React.useState('')
  const [notice, setNotice] = React.useState(null)

  const run = async (label, action) => {
    setPending(label)
    setNotice(null)
    try {
      const value = await action()
      setSnapshot({ status: 'ready', data: value, error: '' })
      return value
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : String(error) })
      return undefined
    } finally {
      setPending('')
    }
  }

  const load = React.useCallback(async () => {
    try {
      const value = await call('state')
      setSnapshot({ status: 'ready', data: value, error: '' })
    } catch (error) {
      setSnapshot({ status: 'error', data: null, error: error instanceof Error ? error.message : String(error) })
    }
  }, [])

  React.useEffect(() => {
    void load()
    const poll = setInterval(() => { void load() }, POLL_MS)
    const clock = setInterval(() => setNow(Date.now()), 15000)
    return () => { clearInterval(poll); clearInterval(clock) }
  }, [load])

  const data = snapshot.data || {}
  const keys = Array.isArray(data.keys) ? data.keys : []
  const busy = pending !== ''
  const ordered = orderedKeys(keys)
  const monthPool = monthlyPool(keys, now)

  if (snapshot.status === 'loading') {
    return h('div', { className: 'ockg-page' }, h('p', { className: 'ockg-hint' }, '加载中…'))
  }
  if (snapshot.status === 'error') {
    return h('div', { className: 'ockg-page' }, h('p', { className: 'ockg-msg', 'data-tone': 'error' }, snapshot.error))
  }

  const useKey = (id) => run('use', async () => {
    const value = await call('use', { id })
    const label = value.keys.find((entry) => entry.active)?.label || '当前 Key'
    const errors = value.harnessErrors || {}
    const failed = Object.keys(errors)
    if (failed.length > 0) {
      const details = failed.map((harnessId) => ((value.harnesses && value.harnesses[harnessId] && value.harnesses[harnessId].name) || harnessId) + '：' + errors[harnessId])
      setNotice({ tone: 'error', text: '已切到「' + label + '」，但 ' + details.join('；') })
    } else {
      setNotice({ tone: 'ok', text: '已切到「' + label + '」，Claude Code / Codex / Pi 的 Key 都已同步（新会话生效）' })
    }
    return value
  })

  // Suggest switching when the active key is almost full and a better one exists.
  const activeEntry = ordered.find((entry) => entry.active) || null
  const bestEntry = ordered.length > 0 ? ordered[0] : null
  const activeWorst = activeEntry !== null ? worstWindow(activeEntry) : null
  const bestWorst = bestEntry !== null ? worstWindow(bestEntry) : null
  const showSwitchSuggestion = activeEntry !== null
    && bestEntry !== null
    && activeEntry.id !== bestEntry.id
    && activeWorst !== null
    && bestWorst !== null
    && activeWorst.percent >= 85
    && bestWorst.percent <= activeWorst.percent - 20

  return h('div', { className: 'ockg-page' }, [
    h('div', { className: 'ockg-top', key: 'top' }, [
      h('h1', { className: 'ockg-title', key: 'title' }, 'OpenCode Go Keys'),
      h('span', { className: 'ockg-hint', key: 'at' }, data.lastUpdated ? '更新于 ' + fmtStamp(data.lastUpdated) : ''),
      h('span', { className: 'ockg-spacer', key: 'spacer' }),
      h('button', {
        key: 'refresh', type: 'button', className: 'ockg-btn', disabled: busy,
        onClick: () => { void run('refresh', () => call('refresh', {})) },
      }, busy ? '处理中…' : '刷新'),
    ]),
    h(SummaryCard, {
      key: 'summary',
      data,
      busy,
      notice: notice !== null && notice.text ? notice : null,
    }),
    h(MonthlyPoolCard, {
      key: 'month-pool',
      pool: monthPool,
      now,
    }),
    showSwitchSuggestion
      ? h('div', { className: 'ockg-suggest', key: 'suggest' }, [
        h('span', { className: 'ockg-suggest-text', key: 'txt' },
          '当前 ', h('b', null, activeEntry.label || activeEntry.id),
          activeWorst.percent >= 100 ? ' 已满' : ' 已用 ' + Math.round(activeWorst.percent) + '%'),
        h('button', {
          key: 'go', type: 'button', className: 'ockg-btn', 'data-kind': 'primary', disabled: busy,
          onClick: () => { void useKey(bestEntry.id) },
        }, '切到 ' + (bestEntry.label || bestEntry.id) + '（已用 ' + Math.round(bestWorst.percent) + '%）'),
      ])
      : null,
    keys.length === 0
      ? h('p', { key: 'empty', className: 'ockg-hint' }, '还没有 Key，在下面添加第一把。')
      : h('div', { className: 'ockg-rows', key: 'keys' }, ordered.map((entry) => h(KeyRow, {
        key: entry.id,
        entry,
        now,
        busy,
        onUse: useKey,
        onRename: (id, label) => { void run('rename', async () => {
          const value = await call('rename', { id, label })
          return value
        }) },
        onRemove: (id) => { void run('remove', async () => {
          const value = await call('remove', { id })
          setNotice({ tone: 'ok', text: '已删除' })
          return value
        }) },
      }))),
    h(AddKey, {
      key: 'add',
      busy,
      emphasize: monthPool !== null && monthPool.tone === 'danger',
      onAdd: (label, secret) => { void run('add', async () => {
        const value = await call('add', { label, key: secret })
        setNotice({ tone: 'ok', text: '已添加并刷新用量' })
        return value
      }) },
    }),
    h('div', { className: 'ockg-links', key: 'links' }, [
      h('a', { key: 'billing', href: 'https://opencode.ai/console/go', target: '_blank', rel: 'noreferrer' }, '订阅与支付'),
      h('span', { key: 's1', className: 'ockg-sep' }, '·'),
      h('a', { key: 'signup', href: 'https://opencode.ai/console/signup', target: '_blank', rel: 'noreferrer' }, '注册新账号'),
      h('span', { key: 's2', className: 'ockg-sep' }, '·'),
      h('a', { key: 'console', href: 'https://opencode.ai/console', target: '_blank', rel: 'noreferrer' }, 'OpenCode 控制台'),
    ]),
    h('p', { className: 'ockg-hint', key: 'foot' }, '进度条从左向右推进：彩色为已用额度、淡灰为已过时间，短的一层叠在上面（右边露灰 = 充裕，露红/黄 = 消耗偏快）。列表按最满限额从低到高排序，点任意一行切到该 Key（同时同步 Claude Code / Codex / Pi，新会话生效）；点名字可改名，点 ⋯ 可看掩码或删除。'),
  ])
}

export default OpenCodeGoKeysPage
