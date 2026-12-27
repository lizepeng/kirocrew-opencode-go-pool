/**
 * OpenCode Go Keys — the Kiro Crew app page.
 *
 * A hand-written ES module (no build step): the dashboard import map supplies
 * `react`, and this default export is the page component the AppHost mounts.
 * Everything the page shows comes from this app's own routes under
 * `/api/apps/opencode-go-keys`.
 *
 * One question drives the layout: which key has room left, and switching to it
 * costs nothing. So the top card names the key Claude Code is actually spending
 * on the top card, and every key is a single table-like row
 * — fixed name column, masked secret, badges, three window chips — that the
 * whole row switches, with the name itself editable in place.
 */
import * as React from 'react'
import {
  h, call, paceOf, paceLabel, toneOf, fmtStamp, clamp, POLL_MS,
} from './shared.mjs'

// ── styling ─────────────────────────────────────────────────────────────────
const CSS = `
.ockg-page{box-sizing:border-box;display:flex;flex-direction:column;gap:10px;width:100%;max-width:720px;padding:18px 20px 28px;margin:0 auto;color:var(--dsw-alias-label-primary,inherit);font-family:inherit}
.ockg-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ockg-title{font-size:16px;line-height:22px;font-weight:600;margin:0}
.ockg-hint{margin:0;font-size:11px;line-height:16px;opacity:.6}
.ockg-links{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;opacity:.65}
.ockg-links a{color:inherit;text-decoration:underline;text-underline-offset:2px;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent)}
.ockg-links a:hover{opacity:1;text-decoration-color:currentColor}
.ockg-links .ockg-sep{opacity:.35}
.ockg-spacer{flex:1 1 auto}
.ockg-card{box-sizing:border-box;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#202127)}
.ockg-btn{height:26px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2,#43444c);border-radius:7px;background:var(--dsw-alias-bg-layer-2,#2a2b32);color:inherit;font-family:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap}
.ockg-btn:hover:not(:disabled){border-color:var(--dsw-alias-label-secondary,#a2a4ad)}
.ockg-btn:disabled{opacity:.45;cursor:default}
.ockg-btn[data-kind="primary"]{background:var(--dsw-alias-brand-primary,#5b8cff);border-color:transparent;color:#fff}
.ockg-btn[data-kind="ghost"]{background:transparent;border-color:transparent;padding:0 6px;opacity:.7}
.ockg-btn[data-kind="ghost"]:hover{opacity:1}
.ockg-btn[data-kind="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;font-size:10.5px;line-height:1;background:var(--dsw-alias-bg-layer-2,#2a2b32);opacity:.85;white-space:nowrap}
.ockg-badge[data-tone="active"]{color:var(--dsw-alias-state-success-primary,#3fb950);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#3fb950) 16%,transparent);opacity:1}
.ockg-badge[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#f85149) 14%,transparent);opacity:1}
.ockg-mask{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;opacity:.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ockg-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-height:26px}
.ockg-line+.ockg-line{margin-top:6px;padding-top:6px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-border-l1,#34353c) 60%,transparent)}
.ockg-label{font-size:11px;line-height:1;opacity:.55;white-space:nowrap}
.ockg-strong{font-size:12.5px;line-height:17px;font-weight:600}
.ockg-harness{display:flex;align-items:center;gap:8px;min-height:22px;flex-wrap:wrap}
.ockg-harness+.ockg-harness{margin-top:2px}
.ockg-harness-name{flex:0 0 92px;font-size:12.5px;line-height:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ockg-money{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.ockg-rows{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#202127);overflow:hidden}
.ockg-key{display:flex;align-items:center;gap:8px;padding:7px 10px;flex-wrap:wrap;cursor:pointer}
.ockg-key+.ockg-key{border-top:1px solid color-mix(in srgb,var(--dsw-alias-border-l1,#34353c) 55%,transparent)}
.ockg-key:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 4%,transparent)}
.ockg-key[data-active="1"]{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#3fb950) 7%,transparent);box-shadow:inset 3px 0 0 var(--dsw-alias-state-success-primary,#3fb950);cursor:default}
.ockg-name-cell{flex:0 0 92px;min-width:0;display:flex;align-items:center}
.ockg-key-name{box-sizing:border-box;width:100%;font-size:12.5px;line-height:18px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:4px;padding:0 2px;margin-left:-2px}
.ockg-key-name:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#e9eaee) 8%,transparent)}
.ockg-rename{box-sizing:border-box;width:100%;height:22px;padding:0 4px;border:1px solid var(--dsw-alias-brand-primary,#5b8cff);border-radius:4px;background:var(--dsw-alias-bg-base,#17181b);color:inherit;font-family:inherit;font-size:12.5px;font-weight:600}
.ockg-mask-cell{flex:0 0 108px;min-width:0}
.ockg-badges{display:flex;align-items:center;gap:4px;flex:0 0 auto;min-width:0}
.ockg-worst{display:flex;flex-direction:column;gap:4px;width:86px;margin-left:auto;flex:0 0 auto}
.ockg-month{display:flex;flex-direction:column;gap:4px;width:42px;flex:0 0 auto}
.ockg-month-line{display:flex;align-items:baseline;justify-content:flex-end;gap:3px}
.ockg-month-label{font-size:10px;line-height:1;opacity:.55}
.ockg-month-value{font-size:14px;line-height:14px;font-weight:600;font-variant-numeric:tabular-nums}
.ockg-month-value[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-month-value[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-month-value[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-month-value[data-tone="idle"]{opacity:.6}
.ockg-month-pct{font-size:10px;line-height:1;opacity:.5}
.ockg-month-bar{position:relative;display:block;height:2px;border-radius:1px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#a2a4ad) 18%,transparent);overflow:visible}
.ockg-month-bar>i{position:absolute;left:0;top:0;bottom:0;border-radius:1px;background:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-month-bar[data-tone="warn"]>i{background:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-month-bar[data-tone="danger"]>i{background:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-month-bar[data-tone="idle"]>i{background:var(--dsw-alias-state-idle-primary,#70727a)}
.ockg-pool{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;margin:0;font-size:11.5px;line-height:16px;opacity:.8}
.ockg-pool b{font-weight:600}
.ockg-worst-line{display:flex;align-items:baseline;justify-content:flex-end;gap:5px}
.ockg-worst-label{font-size:11px;line-height:1;opacity:.6}
.ockg-worst-value{font-size:20px;line-height:20px;font-weight:700;font-variant-numeric:tabular-nums}
.ockg-worst-value[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-worst-value[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-worst-value[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-worst-value[data-tone="idle"]{opacity:.6}
.ockg-worst-pct{font-size:11px;line-height:1;opacity:.55;margin-left:-5px}
.ockg-worst-bar{position:relative;display:block;height:3px;border-radius:2px;background:color-mix(in srgb,var(--dsw-alias-label-secondary,#a2a4ad) 18%,transparent);overflow:visible}
.ockg-worst-bar>i{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:var(--dsw-alias-state-success-primary,#3fb950);transition:width .3s ease}
.ockg-worst-bar[data-tone="warn"]>i{background:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-worst-bar[data-tone="danger"]>i{background:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-worst-bar[data-tone="idle"]>i{background:var(--dsw-alias-state-idle-primary,#70727a)}
.ockg-bar-tick{position:absolute;top:-2px;bottom:-2px;width:1.5px;margin-left:-0.75px;border-radius:1px;background:var(--dsw-alias-label-primary,#e9eaee);opacity:.8;pointer-events:none}
.ockg-month-bar .ockg-bar-tick{top:-1px;bottom:-1px;opacity:.65}
.ockg-pace{font-size:10px;line-height:14px;text-align:right;white-space:nowrap;color:var(--dsw-alias-label-secondary,#a2a4ad);font-variant-numeric:tabular-nums}
.ockg-pace-verdict{font-weight:600}
.ockg-pace-verdict[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
.ockg-pace-verdict[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary,#d29922)}
.ockg-pace-verdict[data-tone="danger"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-pace-verdict[data-tone="muted"]{opacity:.8}
.ockg-pace-verdict[data-tone="idle"]{opacity:.7}
.ockg-actions{flex:0 0 auto;margin-left:6px}
.ockg-edit{width:100%;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px dashed color-mix(in srgb,var(--dsw-alias-border-l1,#34353c) 70%,transparent)}
.ockg-input{box-sizing:border-box;height:28px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1,#34353c);border-radius:6px;background:var(--dsw-alias-bg-base,#17181b);color:inherit;font-family:inherit;font-size:12px;min-width:0}
.ockg-msg{margin:0;font-size:11.5px;line-height:16px}
.ockg-msg[data-tone="error"]{color:var(--dsw-alias-state-error-primary,#f85149)}
.ockg-msg[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#3fb950)}
@media (max-width:560px){
  .ockg-page{padding:14px 14px 24px;gap:8px}
  .ockg-key{gap:6px 6px;padding:8px 9px}
  .ockg-name-cell{flex:0 0 auto;min-width:56px;max-width:46%}
  .ockg-mask-cell{flex:1 1 auto;min-width:0}
  .ockg-badges{flex:0 0 auto}
  .ockg-actions{margin-left:0}
  .ockg-worst{margin-left:auto}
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

// ── the number that decides: the fullest of a key's three windows ───────────
const WINDOW_KINDS = ['rolling', 'weekly', 'monthly']
const WINDOW_LABELS = { rolling: '5h', weekly: '周', monthly: '月' }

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
        worst = { kind, label: WINDOW_LABELS[kind], percent: window.percent }
      }
    }
  }
  return worst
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

// The monthly window is the long-run budget: how much of it is left across all
// keys, and which key refills first. (Per-key monthly readings are on the rows.)
function monthlyPool(keys) {
  let used = 0
  let count = 0
  let missing = 0
  let earliest = null
  for (const entry of keys) {
    const month = (entry.usage || {}).monthly
    if (month && typeof month.percent === 'number' && Number.isFinite(month.percent)) {
      used += month.percent
      count += 1
      const at = typeof month.resetsAt === 'string' ? Date.parse(month.resetsAt) : NaN
      if (Number.isFinite(at) && (earliest === null || at < earliest.at)) {
        earliest = { at, label: entry.label || entry.id }
      }
    } else {
      missing += 1
    }
  }
  if (count === 0) return null
  return { used: Math.round(used), capacity: count * 100, remaining: Math.round(count * 100 - used), earliest, missing }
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

// ── one key row: fixed name column, masked secret, badges, chips ────────────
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
  const monthly = usage.monthly
  const monthlyPercent = monthly && typeof monthly.percent === 'number' && Number.isFinite(monthly.percent) ? monthly.percent : null
  const showMonthly = monthlyPercent !== null && worst !== null && worst.kind !== 'monthly'
  // Time progress of the two readings on the row: the fullest window's bar gets
  // a tick at its elapsed share plus a visible "已过 x% · 节奏" line; the monthly
  // bar gets the same tick so a month that is nearly over reads at a glance.
  const worstPace = worst === null ? null : paceOf(worst.kind, usage[worst.kind], now)
  const worstElapsed = worstPace !== null && worstPace.elapsed !== null ? worstPace.elapsed : null
  const worstPaceLabel = worstPace === null ? null : paceLabel(worstPace)
  const worstVerdict = worstPaceLabel === null || worstPaceLabel.text === '' ? '' : worstPaceLabel.text.split(' · ')[0]
  const monthlyPace = monthlyPercent === null ? null : paceOf('monthly', monthly, now)
  const monthlyElapsed = monthlyPace !== null && monthlyPace.elapsed !== null ? monthlyPace.elapsed : null
  const commit = () => {
    setRenaming(false)
    const next = label.trim()
    if (next !== '' && next !== (entry.label || '')) props.onRename(entry.id, next)
  }
  return h('div', {
    className: 'ockg-key',
    'data-active': entry.active ? '1' : '0',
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
    h('span', { className: 'ockg-name-cell', key: 'name-cell' }, renaming
      ? h('input', {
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
        className: 'ockg-key-name',
        title: '点一下改名',
        onClick: (event) => { event.stopPropagation(); if (entry.active) { setRenaming(true) } else { setRenaming(true) } },
      }, entry.label || entry.id)),
    h('span', { className: 'ockg-mask-cell', key: 'mask' }, h('span', { className: 'ockg-mask', title: entry.masked }, entry.masked || '')),
    (entry.active || entry.usageError)
      ? h('span', { className: 'ockg-badges', key: 'badges' }, [
        entry.active ? h('span', { key: 'active', className: 'ockg-badge', 'data-tone': 'active' }, '使用中') : null,
        entry.usageError ? h('span', { key: 'err', className: 'ockg-msg', 'data-tone': 'error', title: entry.usageError }, '无用量') : null,
      ])
      : null,
    h('span', {
      className: 'ockg-worst',
      key: 'worst',
      title: (worst === null ? '还没有用量数据'
        : '最满的限额：' + worst.label + ' ' + Math.round(worst.percent) + '%'
          + (worstElapsed === null ? '' : ' · 时间进度 ' + Math.round(worstElapsed) + '%（已过）')
          + (worstPaceLabel !== null && worstPaceLabel.text !== '' ? ' · ' + worstPaceLabel.text : ''))
        + ' · 三个限额：' + breakdown,
    }, worst === null
      ? h('span', { className: 'ockg-hint', style: { textAlign: 'right' } }, '--')
      : [
        h('span', { className: 'ockg-worst-line', key: 'line' }, [
          h('span', { className: 'ockg-worst-label', key: 'label' }, worst.label),
          h('span', { className: 'ockg-worst-value', key: 'value', 'data-tone': toneOf(worst.percent) }, String(Math.round(worst.percent))),
          h('span', { className: 'ockg-worst-pct', key: 'pct' }, '%'),
        ]),
        h('span', { className: 'ockg-worst-bar', key: 'bar', 'data-tone': toneOf(worst.percent) },
          h('i', { style: { width: clamp(worst.percent, 0, 100) + '%' } }),
          worstElapsed === null ? null : h('em', {
            key: 'tick',
            className: 'ockg-bar-tick',
            style: { left: clamp(worstElapsed, 0, 100) + '%' },
            title: '时间进度：已过 ' + Math.round(worstElapsed) + '%',
          })),
        worstElapsed === null
          ? null
          : h('span', {
            className: 'ockg-pace',
            key: 'pace',
            title: (worstPaceLabel !== null ? worstPaceLabel.text + ' · ' : '') + '窗口时间已过 ' + Math.round(worstElapsed) + '%',
          }, [
            '已过 ' + Math.round(worstElapsed) + '%',
            worstVerdict === ''
              ? null
              : h('b', { key: 'v', className: 'ockg-pace-verdict', 'data-tone': worstPaceLabel.tone }, ' · ' + worstVerdict),
          ]),
      ]),
    showMonthly
      ? h('span', {
        className: 'ockg-month',
        key: 'month',
        title: '月额度 ' + Math.round(monthlyPercent) + '%'
          + (monthlyElapsed === null ? '' : ' · 时间进度已过 ' + Math.round(monthlyElapsed) + '%')
          + (monthly && typeof monthly.resetsAt === 'string' ? ' · ' + fmtStamp(monthly.resetsAt) + ' 重置' : '')
          + (monthlyPace !== null && paceLabel(monthlyPace).text !== '' ? ' · ' + paceLabel(monthlyPace).text : '')
          + (worst && worst.kind !== 'monthly' ? '（当前最满的是' + worst.label + '，但月额度是长期的总量）' : ''),
      }, [
        h('span', { className: 'ockg-month-line', key: 'line' }, [
          h('span', { className: 'ockg-month-label', key: 'label' }, '月'),
          h('span', { className: 'ockg-month-value', key: 'value', 'data-tone': toneOf(monthlyPercent) }, String(Math.round(monthlyPercent))),
          h('span', { className: 'ockg-month-pct', key: 'pct' }, '%'),
        ]),
        h('span', { className: 'ockg-month-bar', key: 'bar', 'data-tone': toneOf(monthlyPercent) },
          h('i', { style: { width: clamp(monthlyPercent, 0, 100) + '%' } }),
          monthlyElapsed === null ? null : h('em', {
            key: 'tick',
            className: 'ockg-bar-tick',
            style: { left: clamp(monthlyElapsed, 0, 100) + '%' },
            title: '月额度时间进度：已过 ' + Math.round(monthlyElapsed) + '%',
          })),
      ])
      : null,
    h('span', { className: 'ockg-actions', key: 'actions' },
      h('button', {
        type: 'button', className: 'ockg-btn', 'data-kind': 'ghost', disabled: props.busy,
        title: '删除', onClick: (event) => { event.stopPropagation(); setMenu(!menu); setConfirmDelete(false) },
      }, '⋯')),
    menu
      ? h('div', { className: 'ockg-edit', key: 'menu', onClick: (event) => event.stopPropagation() }, confirmDelete
        ? [
          h('span', { key: 'q', className: 'ockg-hint' }, '删除「' + (entry.label || entry.id) + '」？'),
          h('button', { key: 'yes', type: 'button', className: 'ockg-btn', 'data-kind': 'danger', disabled: props.busy, onClick: () => { setMenu(false); props.onRemove(entry.id) } }, '确认删除'),
        ]
        : [
          h('button', { key: 'del', type: 'button', className: 'ockg-btn', 'data-kind': 'danger', disabled: props.busy, onClick: () => setConfirmDelete(true) }, '删除'),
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
      type: 'button', className: 'ockg-btn', disabled: props.busy, onClick: () => setOpen(true),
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
    h('div', { className: 'ockg-edit', key: 'inputs', style: { borderTop: 'none', paddingTop: 0 } }, [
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
  const monthPool = monthlyPool(keys)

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
    monthPool === null
      ? null
      : h('p', { className: 'ockg-pool', key: 'month-pool' }, [
        h('span', { key: 'a' }, '月额度合计'),
        h('span', { key: 'b' }, '剩 ', h('b', null, String(monthPool.remaining) + ' / ' + String(monthPool.capacity)), ' 点（已用 ' + String(monthPool.used) + '）'),
        monthPool.earliest !== null
          ? h('span', { key: 'c', className: 'ockg-hint' }, '· 最近回血 ' + fmtStamp(new Date(monthPool.earliest.at).toISOString()) + '（' + monthPool.earliest.label + '）')
          : null,
        monthPool.missing > 0
          ? h('span', { key: 'd', className: 'ockg-hint' }, '· ' + String(monthPool.missing) + ' 把暂无月用量')
          : null,
      ]),
    h(AddKey, {
      key: 'add',
      busy,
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
    h('p', { className: 'ockg-hint', key: 'foot' }, '按「最满的那个限额」（5h / 周 / 月里已用百分比最高的）从少到多排序，大号字就是它；条形里的白线是时间进度，数字下面的「已过 x% · 偏快/正常/偏慢」是窗口时间过了多少；旁边的小号「月」是月额度（没显示就说明最满的本来就是月）。点任意一行切到该 Key（同时同步 Claude Code / Codex / Pi 的 Key，新会话生效）；点名字可原地改名。'),
  ])
}

export default OpenCodeGoKeysPage
