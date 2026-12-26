/**
 * Helpers shared by the app's page and its desktop panel: the pace model, money
 * formatting, the app-API client, and a tiny createElement binding.
 */
import * as React from 'react'

export const h = React.createElement
export const API_BASE = '/api/apps/opencode-go-keys'
export const POLL_MS = 20000

const SPAN_MS = { rolling: 5 * 3600_000, weekly: 7 * 86400_000 }

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function windowStart(kind, endMs) {
  if (kind !== 'monthly') return endMs - SPAN_MS[kind]
  const end = new Date(endMs)
  const day = end.getDate()
  const start = new Date(end)
  start.setDate(1)
  start.setMonth(start.getMonth() - 1)
  const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  start.setDate(Math.min(day, days))
  return start.getTime()
}

export function paceOf(kind, window, nowMs) {
  if (!window || typeof window !== 'object') return null
  const end = typeof window.resetsAt === 'string' ? Date.parse(window.resetsAt) : NaN
  if (!Number.isFinite(end)) return null
  const start = windowStart(kind, end)
  const span = end - start
  if (!(span > 0)) return null
  const now = clamp(nowMs, start, end)
  const elapsed = clamp(((now - start) / span) * 100, 0, 100)
  const used = typeof window.percent === 'number' && Number.isFinite(window.percent) ? clamp(window.percent, 0, 100) : null
  if (used === null) return { used: null, elapsed, projected: null, verdict: 'idle' }
  if (elapsed < 1) return { used, elapsed, projected: null, verdict: 'start' }
  const raw = (used / elapsed) * 100
  const projected = Math.round(raw)
  let verdict = 'even'
  if (raw > 100.5 || used > elapsed + 12) verdict = 'fast'
  else if (used < elapsed - 12) verdict = 'slow'
  return { used, elapsed, projected, verdict }
}

export function paceLabel(pace) {
  if (pace === null || pace.elapsed === null) return { text: '', tone: 'idle' }
  if (pace.used === null) return { text: '—', tone: 'idle' }
  if (pace.verdict === 'start') return { text: '刚开始', tone: 'idle' }
  const projection = pace.verdict === 'fast' && pace.projected >= 100
    ? '会提前用满'
    : '预计 ' + pace.projected
  if (pace.verdict === 'fast') return { text: '偏快 · ' + projection, tone: pace.projected >= 150 ? 'danger' : 'warn' }
  if (pace.verdict === 'slow') return { text: '偏慢 · ' + projection, tone: 'muted' }
  return { text: '正常 · ' + projection, tone: 'ok' }
}

export function toneOf(percent) {
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'idle'
  if (percent >= 90) return 'danger'
  if (percent >= 70) return 'warn'
  return 'ok'
}

export function fmtStamp(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return (date.getMonth() + 1) + '/' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

const TONE_COLOR = {
  ok: 'var(--dsw-alias-state-success-primary, #3fb950)',
  warn: 'var(--dsw-alias-state-warn-primary, #d29922)',
  danger: 'var(--dsw-alias-state-error-primary, #f85149)',
  idle: 'var(--dsw-alias-state-idle-primary, #70727a)',
}

/**
 * The DSH-plugin silhouette: three nested rings (outer = month, middle = week,
 * inner = rolling 5-hour). The coloured arc is the used share, the pale arc the
 * window's elapsed share, and the shorter one is painted last (opaque) so the
 * other shows only past the point where it is beaten.
 */
export function NestedRings(props) {
  const size = props.size || 52
  const center = size / 2
  const stroke = Math.max(2.4, size * 0.05)
  const elapsedValue = (kind, window) => {
    const pace = paceOf(kind, window, props.now || Date.now())
    return pace === null || pace.elapsed === null ? null : clamp(pace.elapsed, 0, 100)
  }
  const rings = [
    { kind: 'monthly', radius: size * 0.404 },
    { kind: 'weekly', radius: size * 0.260 },
    { kind: 'rolling', radius: size * 0.125 },
  ]
  const children = []
  for (const ring of rings) {
    const window = (props.windows || {})[ring.kind]
    const used = window && typeof window.percent === 'number' && Number.isFinite(window.percent)
      ? clamp(window.percent, 0, 100)
      : null
    const elapsed = elapsedValue(ring.kind, window)
    const circumference = 2 * Math.PI * ring.radius
    const rotate = 'rotate(-90 ' + center + ' ' + center + ')'
    const tone = used === null ? 'idle' : (used >= 90 ? 'danger' : (used >= 70 ? 'warn' : 'ok'))
    children.push(h('circle', {
      key: ring.kind + '-track', cx: center, cy: center, r: ring.radius,
      fill: 'none', stroke: 'color-mix(in srgb, var(--dsw-alias-label-secondary, #a2a4ad) 20%, transparent)',
      strokeWidth: stroke,
    }))
    const usedArc = h('circle', {
      key: ring.kind + '-used', cx: center, cy: center, r: ring.radius, fill: 'none',
      stroke: TONE_COLOR[tone], strokeWidth: stroke, strokeLinecap: 'round',
      strokeDasharray: circumference, strokeDashoffset: circumference * (1 - (used === null ? 0 : used) / 100),
      transform: rotate,
    })
    const timeArc = elapsed === null || elapsed <= 0 ? null : h('circle', {
      key: ring.kind + '-time', cx: center, cy: center, r: ring.radius, fill: 'none',
      stroke: 'color-mix(in srgb, var(--dsw-alias-label-primary, #e9eaee) 60%, transparent)',
      strokeWidth: stroke, strokeLinecap: 'round',
      strokeDasharray: circumference, strokeDashoffset: circumference * (1 - elapsed / 100),
      transform: rotate,
    })
    const usedAhead = elapsed !== null && used !== null && used > elapsed
    const ordered = usedAhead ? [usedArc, timeArc] : [timeArc, usedArc]
    for (const arc of ordered) if (arc !== null) children.push(arc)
  }
  return h('svg', {
    viewBox: '0 0 ' + size + ' ' + size, width: size, height: size,
    'aria-hidden': true, focusable: 'false',
  }, children)
}

const CURRENCY_SYMBOL = { CNY: '¥', USD: '$' }

export function formatMoney(info) {
  const symbol = CURRENCY_SYMBOL[info.currency] || (info.currency ? info.currency + ' ' : '')
  const value = Number(info.total)
  return symbol + (Number.isFinite(value) ? value.toFixed(2) : String(info.total))
}

export async function call(method, body) {
  const response = await fetch(API_BASE + '/' + method, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok !== true) throw new Error(data.error || ('HTTP ' + response.status))
  return data.value
}
