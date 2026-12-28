import {
  addDays, atTime, clock, daysBetween, toDateStr, today, weekday, weekStart,
} from './dates'
import type {
  DateStr, FocusSession, Note, Priority, Project, Repeat, Routine, State, Task, TimeStr, Timer, Tone,
} from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const priorityTone: Record<Priority, Tone> = { high: 'red', medium: 'orange', low: 'blue' }

/* ---------- Projects and tasks ---------- */

export function projectProgress(p: Project, tasks: Task[]) {
  const mine = tasks.filter((t) => t.projectId === p.id)
  const done = mine.filter((t) => t.doneAt).length
  // Smart tracking also counts finished sub-tasks, so progress moves before a task is done.
  const units = mine.reduce((sum, t) => {
    if (t.doneAt) return sum + 1
    if (!p.settings.smartProgress || !t.subtasks.length) return sum
    return sum + t.subtasks.filter((s) => s.done).length / (t.subtasks.length + 1)
  }, 0)
  const overdue = mine.filter(isOverdue).length
  const percent = p.completedAt ? 100 : pct(units, mine.length)
  return { total: mine.length, done, left: mine.length - done, overdue, percent }
}

export const isOverdue = (t: Task) => !t.doneAt && !!t.due && t.due < today()

/** Spreads tasks evenly from the day after `start` to `end`. */
export function spreadDates(count: number, start: DateStr, end: DateStr): DateStr[] {
  const span = Math.max(0, daysBetween(start, end))
  return Array.from({ length: count }, (_, i) =>
    addDays(start, Math.round((span * (i + 1)) / count)),
  )
}

export type TaskGroup = { title: string; tasks: Task[] }

export function groupTasks(tasks: Task[]): TaskGroup[] {
  const now = today()
  const groups: TaskGroup[] = ['Overdue', 'Today', 'Tomorrow', 'This week', 'Later', 'No date', 'Completed']
    .map((title) => ({ title, tasks: [] }))
  const put = (title: string, t: Task) => groups.find((g) => g.title === title)!.tasks.push(t)
  for (const t of tasks) {
    if (t.doneAt) put(toDateStr(new Date(t.doneAt)) === now ? 'Today' : 'Completed', t)
    else if (!t.due) put('No date', t)
    else {
      const n = daysBetween(now, t.due)
      put(n < 0 ? 'Overdue' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? 'This week' : 'Later', t)
    }
  }
  for (const g of groups) {
    g.tasks.sort((a, b) =>
      g.title === 'Completed'
        ? (b.doneAt ?? 0) - (a.doneAt ?? 0)
        : Number(!!a.doneAt) - Number(!!b.doneAt) || (a.due ?? '').localeCompare(b.due ?? ''),
    )
  }
  return groups.filter((g) => g.tasks.length)
}

/** Tasks that count for today's progress: due today, or finished today. */
export function todaysTasks(tasks: Task[]) {
  const now = today()
  return tasks.filter((t) => (t.doneAt ? toDateStr(new Date(t.doneAt)) === now : t.due === now))
}

/* ---------- Routines ---------- */

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function joinWords(words: string[]) {
  if (words.length < 2) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

export function repeatText(r: Pick<Routine, 'repeat' | 'days'>, short = false) {
  if (r.repeat === 'daily' || (r.repeat === 'weekly' && r.days.length === 7)) return 'Every day'
  if (r.repeat === 'once') return 'Once'
  return joinWords([...r.days].sort().map((d) => (short ? DAY_NAMES[d].slice(0, 3) : DAY_NAMES[d])))
}

export function occursOn(
  r: { repeat: Repeat; days?: number[]; start: DateStr },
  date: DateStr,
): boolean {
  if (date < r.start) return false
  if (r.repeat === 'daily') return true
  if (r.repeat === 'once') return date === r.start
  return (r.days ?? [weekday(r.start)]).includes(weekday(date))
}

/** Finished times in a row, looking back from today. Today only counts once it is done. */
export function streak(r: Routine): number {
  let n = 0
  let d = today()
  if (occursOn(r, d) && !r.doneDates.includes(d)) d = addDays(d, -1)
  for (let i = 0; i < 3660 && d >= r.start; i++, d = addDays(d, -1)) {
    if (!occursOn(r, d)) continue
    if (!r.doneDates.includes(d)) break
    n++
  }
  return n
}

export function routineStats(r: Routine) {
  const month = today().slice(0, 7)
  const thisMonth = r.doneDates.filter((d) => d.startsWith(month)).length
  let due = 0
  let done = 0
  for (let i = 0; i < 30; i++) {
    const d = addDays(today(), -i)
    if (!occursOn(r, d)) continue
    const isDone = r.doneDates.includes(d)
    if (i === 0 && !isDone) continue
    due++
    if (isDone) done++
  }
  return { streak: streak(r), thisMonth, rate: pct(done, due) }
}

export const stepMinutes = (r: Pick<Routine, 'steps'>) =>
  r.steps.reduce((sum, s) => sum + s.minutes, 0)

/* ---------- Timers ---------- */

/** The longest custom timer, in minutes: 9 hours 59 minutes. */
const MAX_LENGTH = 599

/** Moves a length up or down. Steps of 5 minutes land on 5, 10, 15 and so on. */
export function stepLength(minutes: number, by: number) {
  const next = Math.abs(by) === 5 ? (by > 0 ? Math.floor(minutes / 5) + 1 : Math.ceil(minutes / 5) - 1) * 5 : minutes + by
  return Math.min(MAX_LENGTH, Math.max(5, next))
}

export function elapsed(t: Timer, now = Date.now()) {
  const run = t.startedAt ? (now - t.startedAt) / 1000 : 0
  const total = t.banked + Math.max(0, run)
  return t.total === null ? total : Math.min(total, t.total)
}

export function focusByDay(sessions: FocusSession[]) {
  const start = weekStart(today())
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i)
    const seconds = sessions
      .filter((s) => toDateStr(new Date(s.at)) === day)
      .reduce((sum, s) => sum + s.seconds, 0)
    return { day, minutes: seconds / 60 }
  })
}

/* ---------- Notes: spotting a date, a place and a phone number ---------- */

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december']

function findTime(text: string): TimeStr | null {
  const m = text.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\b/i)
  if (m) {
    const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)
    return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`
  }
  const h24 = text.match(/\bat ([01]?\d|2[0-3]):([0-5]\d)\b/i)
  if (h24) return `${h24[1].padStart(2, '0')}:${h24[2]}`
  return /\bnoon\b/i.test(text) ? '12:00' : null
}

function findDate(text: string, from: DateStr): DateStr | null {
  const low = text.toLowerCase()
  const md = low.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? (\d{1,2})(?:st|nd|rd|th)?\b(?:,? (\d{4}))?/,
  )
  if (md) {
    const month = MONTHS.findIndex((x) => x.startsWith(md[1].slice(0, 3)))
    const day = Number(md[2])
    const year = md[3] ? Number(md[3]) : Number(from.slice(0, 4))
    const d = new Date(year, month, day)
    if (d.getMonth() === month && d.getDate() === day) {
      let s = toDateStr(d)
      if (!md[3] && s < from) s = toDateStr(new Date(year + 1, month, day))
      return s
    }
  }
  if (/\btomorrow\b/.test(low)) return addDays(from, 1)
  if (/\b(today|tonight)\b/.test(low)) return from
  const wd = low.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
  if (wd) {
    const target = DAY_NAMES.findIndex((d) => d.toLowerCase() === wd[1])
    // A weekday means the next one, so "Thursday" written on a Thursday is a week away.
    return addDays(from, (target - weekday(from) + 7) % 7 || 7)
  }
  return null
}

export interface NoteFacts {
  date: DateStr | null
  time: TimeStr | null
  place: string | null
  phone: string | null
}

export function readNote(text: string, from: DateStr): NoteFacts {
  const phone = text.match(/(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/)?.[0] ?? null
  const place =
    text.match(/^\s*(?:location|address|place|where)\s*:\s*(.+)$/im)?.[1].trim() ??
    text.match(
      /\b\d{1,5} (?:[A-Z][\w']* ){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|BLVD|Drive|Dr|Lane|Ln|Way|Court|Ct)\b[^\n.]*/,
    )?.[0].trim() ??
    null
  return { date: findDate(text, from), time: findTime(text), place, phone }
}

export const noteText = (n: Pick<Note, 'title' | 'body' | 'checklist'>) =>
  [n.title, n.body, ...n.checklist.map((c) => `- ${c.text}`)].filter(Boolean).join('\n')

export const factsOf = (n: Note) => readNote(`${n.title}\n${n.body}`, toDateStr(new Date(n.createdAt)))

/** Note reminders arrive at 6 PM the evening before. */
export const noteReminderAt = (date: DateStr) => ({ date: addDays(date, -1), time: '18:00' })

/* ---------- Calendar ---------- */

export interface CalendarItem {
  key: string
  title: string
  detail: string
  icon: string
  tone: Tone
  time: string
  /** Daily habits are listed but do not mark the day as busy. */
  quiet?: boolean
  go: { name: string; id?: string }
}

export function calendarItems(s: State, date: DateStr): CalendarItem[] {
  const out: CalendarItem[] = []
  for (const m of s.meetings)
    if (m.date === date)
      out.push({
        key: m.id, title: m.title, detail: `${clock(m.start)} to ${clock(m.end)}`, time: m.start,
        icon: 'people', tone: m.label === 'High' ? 'red' : m.label === 'Medium' ? 'blue' : 'green',
        go: { name: 'meeting', id: m.id },
      })
  for (const p of s.projects) {
    if (p.start === date)
      out.push({ key: p.id + 's', title: `${p.name} starts`, detail: 'All day', time: '', icon: 'folder', tone: 'blue', go: { name: 'project', id: p.id } })
    if (p.end === date)
      out.push({ key: p.id + 'e', title: `${p.name} is due`, detail: 'All day', time: '', icon: 'trophy', tone: 'orange', go: { name: 'project', id: p.id } })
  }
  for (const t of s.tasks)
    if (t.due === date && !t.doneAt)
      out.push({ key: t.id, title: t.title, detail: 'Task due', time: '', icon: 'check-square', tone: priorityTone[t.priority], go: { name: 'task', id: t.id } })
  for (const n of s.notes) {
    if (!n.onCalendar) continue
    const f = factsOf(n)
    if (f.date === date)
      out.push({
        key: n.id, title: n.title, detail: [f.time && clock(f.time), f.place].filter(Boolean).join(', ') || 'All day',
        time: f.time ?? '', icon: 'calendar3', tone: 'blue', go: { name: 'note', id: n.id },
      })
  }
  for (const r of s.routines)
    if (occursOn(r, date))
      out.push({
        key: r.id, title: r.name, detail: `${clock(r.time)}, ${shortDuration(r.duration)}`, time: r.time,
        icon: r.icon, tone: r.tone, quiet: r.repeat === 'daily', go: { name: 'routine', id: r.id },
      })
  for (const r of s.reminders)
    if (r.on && occursOn({ repeat: r.repeat, start: r.date }, date))
      out.push({ key: r.id, title: r.title, detail: `Reminder, ${clock(r.time)}`, time: r.time, icon: 'bell', tone: r.tone, quiet: r.repeat === 'daily', go: { name: 'reminder', id: r.id } })
  return out.sort((a, b) => a.time.localeCompare(b.time))
}

const shortDuration = (min: number) =>
  min < 60 ? `${min} min` : `${min / 60} hour${min === 60 ? '' : 's'}`

/* ---------- Alerts that appear while the app is open ---------- */

export interface Alert {
  key: string
  title: string
  detail: string
  icon: string
  tone: Tone
  at: number
  go: { name: string; id?: string }
}

export function upcomingAlerts(s: State, date: DateStr): Alert[] {
  const out: Alert[] = []
  if (s.settings.reminders) {
    for (const r of s.reminders)
      if (r.on && occursOn({ repeat: r.repeat, start: r.date }, date))
        out.push({ key: `${r.id}@${date}`, title: r.title, detail: clock(r.time), icon: r.icon, tone: r.tone, at: +atTime(date, r.time), go: { name: 'reminder', id: r.id } })
    for (const r of s.routines) {
      if (!r.remind || !occursOn(r, date) || r.doneDates.includes(date)) continue
      const start = +atTime(date, r.time)
      out.push({ key: `${r.id}@${date}`, title: `${r.name} starts at ${clock(r.time)}`, detail: '15 minutes before', icon: r.icon, tone: r.tone, at: start - 15 * 60_000, go: { name: 'routine', id: r.id } })
      if (r.repeatUntilDone)
        for (let i = 1; i <= 6; i++)
          out.push({ key: `${r.id}@${date}+${i}`, title: `Time for ${r.name}`, detail: 'Repeats until it is done', icon: r.icon, tone: r.tone, at: start + (i - 1) * 5 * 60_000, go: { name: 'routine', id: r.id } })
    }
    for (const m of s.meetings)
      if (m.remind && m.date === date)
        out.push({ key: `${m.id}@${date}`, title: m.title, detail: `${clock(m.start)} to ${clock(m.end)}`, icon: 'people', tone: 'blue', at: +atTime(date, m.start) - 15 * 60_000, go: { name: 'meeting', id: m.id } })
    for (const n of s.notes) {
      const f = n.remind ? factsOf(n) : null
      if (!f?.date) continue
      const r = noteReminderAt(f.date)
      if (r.date === date)
        out.push({ key: `${n.id}@${date}`, title: n.title, detail: `Tomorrow${f.time ? `, ${clock(f.time)}` : ''}`, icon: 'journal', tone: 'orange', at: +atTime(date, r.time), go: { name: 'note', id: n.id } })
    }
  }
  if (s.settings.dueDates)
    for (const t of s.tasks) {
      if (!t.remind || t.doneAt || !t.due) continue
      const project = s.projects.find((p) => p.id === t.projectId)
      if (project && !project.settings.taskReminders) continue
      const n = daysBetween(date, t.due)
      if (n === 0 || n === 1)
        out.push({ key: `${t.id}@${date}`, title: t.title, detail: n ? 'Due tomorrow' : 'Due today', icon: 'check-square', tone: priorityTone[t.priority], at: +atTime(date, '09:00'), go: { name: 'task', id: t.id } })
    }
  return out.sort((a, b) => b.at - a.at)
}

/** Quiet hours run from 10 PM to 7 AM. */
export const isQuiet = (d: Date) => d.getHours() >= 22 || d.getHours() < 7

/* ---------- Icons picked from words ---------- */

const ICON_WORDS: [RegExp, string, Tone][] = [
  [/water|drink|tea|coffee/i, 'droplet', 'blue'],
  [/read|book|study|learn/i, 'book', 'orange'],
  [/run|bike|cycl|sport/i, 'bike', 'red'],
  [/workout|gym|train|stretch|yoga|exercise/i, 'stopwatch', 'purple'],
  [/walk|dog|travel|trip|visit/i, 'geo', 'green'],
  [/sleep|bed|meditat|breath|rest/i, 'moon', 'purple'],
  [/wake|morning/i, 'sunrise', 'orange'],
  [/shop|grocer|cook|meal|recipe|food|buy/i, 'cart', 'red'],
  [/list|pack|clean|tidy/i, 'list-check', 'purple'],
  [/write|journal|diary/i, 'journal', 'orange'],
]

export function iconFor(text: string, icon: string, tone: Tone): { icon: string; tone: Tone } {
  const hit = ICON_WORDS.find(([re]) => re.test(text))
  return hit ? { icon: hit[1], tone: hit[2] } : { icon, tone }
}
