import type { DateStr, TimeStr } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toDateStr = (d: Date): DateStr =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function parseDate(s: DateStr): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const today = (): DateStr => toDateStr(new Date())

export function addDays(s: DateStr, n: number): DateStr {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

export const daysBetween = (a: DateStr, b: DateStr) =>
  Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000)

export const weekday = (s: DateStr) => parseDate(s).getDay()

/** Sunday of the week that holds `s`. */
export const weekStart = (s: DateStr) => addDays(s, -weekday(s))

export function atTime(date: DateStr, time: TimeStr): Date {
  const d = parseDate(date)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d
}

const fmt = (s: DateStr | Date, o: Intl.DateTimeFormatOptions) =>
  (typeof s === 'string' ? parseDate(s) : s).toLocaleDateString('en-US', o)

export const longDate = (s: DateStr | Date) =>
  fmt(s, { month: 'long', day: 'numeric', year: 'numeric' })
export const dayDate = (s: DateStr | Date) =>
  fmt(s, { weekday: 'long', month: 'long', day: 'numeric' })
export const shortDate = (s: DateStr | Date) => fmt(s, { month: 'short', day: 'numeric' })
export const mediumDate = (s: DateStr | Date) =>
  fmt(s, { month: 'short', day: 'numeric', year: 'numeric' })
export const monthName = (s: DateStr | Date) => fmt(s, { month: 'long', year: 'numeric' })
export const weekdayName = (s: DateStr | Date) => fmt(s, { weekday: 'long' })

export function clock(t: TimeStr): string {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`
}

export const clockOf = (d: Date | number): string => {
  const x = new Date(d)
  return clock(`${x.getHours()}:${x.getMinutes()}`)
}

/** Due dates in words: "today", "tomorrow", "Friday" or "Jul 25". */
export function dueWord(s: DateStr): string {
  const n = daysBetween(today(), s)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n > 1 && n < 7) return weekdayName(s)
  return shortDate(s)
}

export function dayWord(at: number): string {
  const s = toDateStr(new Date(at))
  const n = daysBetween(s, today())
  if (n === 0) return 'Today'
  if (n === 1) return 'Yesterday'
  return longDate(s).replace(/, \d{4}$/, '')
}

export function ago(at: number): string {
  const min = Math.max(0, Math.round((Date.now() - at) / 60_000))
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

/** 135 -> "2 h 15 min" */
export function minutesText(min: number): string {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  if (!h) return `${m} min`
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`
}

/** 120 -> "2 hours" */
export function durationText(min: number): string {
  if (min < 60) return `${min} minutes`
  const h = min / 60
  return `${h} hour${h === 1 ? '' : 's'}`
}

export function hms(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(pad).join(':')
}

/** Weeks of a month as rows of seven, with null for blank cells. */
export function monthGrid(year: number, month: number): (DateStr | null)[][] {
  const first = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (DateStr | null)[] = Array(first).fill(null)
  for (let d = 1; d <= count; d++) cells.push(toDateStr(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  const rows = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  return rows
}
