import { useEffect, useRef, useState } from 'react'
import { addDays, clock, dayDate, longDate, monthGrid, monthName, parseDate, toDateStr, today } from './dates'
import { Icon } from './icons'
import type { DateStr, TimeStr } from './types'
import { stepLength } from './logic'
import { Button, Sheet, cx } from './ui'

const HEAD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function MonthGrid({ month, value, onPick, min, marked, short, autoFocus }: {
  /** Any date inside the month to show. */
  month: DateStr
  value: DateStr | null
  onPick: (d: DateStr) => void
  min?: DateStr
  marked?: (d: DateStr) => boolean
  short?: boolean
  autoFocus?: boolean
}) {
  const d = parseDate(month)
  const rows = monthGrid(d.getFullYear(), d.getMonth())
  const grid = useRef<HTMLTableElement>(null)
  const now = today()
  const days = rows.flat().filter((x): x is DateStr => !!x && !(min && x < min))
  // Only one day is in the tab order; arrow keys move between the rest.
  const stop = days.includes(value ?? '') ? value : days.includes(now) ? now : days[0]

  useEffect(() => {
    if (autoFocus) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [autoFocus, month])

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const from = (e.target as HTMLElement).dataset.day
    if (!step || !from) return
    e.preventDefault()
    const to = addDays(from, step)
    if (min && to < min) return
    grid.current?.querySelector<HTMLElement>(`[data-day="${to}"]`)?.focus()
  }

  return (
    <table className={cx('month', short && 'short')} ref={grid} onKeyDown={onKeyDown}>
      <thead>
        <tr>{HEAD.map((h) => <th key={h} scope="col">{short ? h.slice(0, 2) : h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((day, j) => (
              <td key={j}>
                {day && (
                  <button
                    type="button" data-day={day} tabIndex={day === stop ? 0 : -1} disabled={!!min && day < min}
                    className={cx(day === value && 'on', day === now && 'now', marked?.(day) && 'marked')}
                    aria-pressed={day === value} aria-current={day === now ? 'date' : undefined}
                    aria-label={dayDate(day) + (marked?.(day) ? ', has plans' : '')}
                    onClick={() => onPick(day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function MonthSwitch({ month, onChange }: { month: DateStr; onChange: (d: DateStr) => void }) {
  const d = parseDate(month)
  const move = (n: number) => onChange(toDateStr(new Date(d.getFullYear(), d.getMonth() + n, 1)))
  return (
    <div className="month-switch">
      <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}><Icon name="left" /></button>
      <strong aria-live="polite">{monthName(month)}</strong>
      <button type="button" className="icon-btn" aria-label="Next month" onClick={() => move(1)}><Icon name="right" /></button>
    </div>
  )
}

export function DateSheet({ label, value, min, onPick, onClose }: {
  label: string
  value: DateStr | null
  min?: DateStr
  onPick: (d: DateStr) => void
  onClose: () => void
}) {
  const [pick, setPick] = useState(value ?? (min && min > today() ? min : today()))
  const [month, setMonth] = useState(pick)
  return (
    <Sheet eyebrow={label} title={longDate(pick)} hideClose onClose={onClose}>
      {(close) => (
        <>
          <MonthSwitch month={month} onChange={setMonth} />
          <div className="month-space"><MonthGrid month={month} value={pick} min={min} onPick={setPick} /></div>
          <div className="pair">
            <Button kind="plain" onClick={() => close()}>Cancel</Button>
            <Button onClick={() => { onPick(pick); close() }}>Set date</Button>
          </div>
        </>
      )}
    </Sheet>
  )
}

const TIMES: TimeStr[] = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
  // Early hours come last, because few plans start then.
  .sort((a, b) => Number(a < '06:00') - Number(b < '06:00') || a.localeCompare(b))

export function TimeSheet({ label, value, onPick, onClose }: {
  label: string
  value: TimeStr | null
  onPick: (t: TimeStr) => void
  onClose: () => void
}) {
  const [pick, setPick] = useState(value ?? '09:00')
  return (
    <Sheet eyebrow={label} title={clock(pick)} hideClose onClose={onClose}>
      {(close) => (
        <>
          <div className="times" role="group" aria-label="Times">
            {TIMES.map((t) => (
              <button key={t} type="button" className={cx(t === pick && 'on')} aria-pressed={t === pick} onClick={() => setPick(t)}>{clock(t)}</button>
            ))}
          </div>
          <label className="exact">
            Exact time
            <input type="time" value={pick} onChange={(e) => e.target.value && setPick(e.target.value)} />
          </label>
          <div className="pair">
            <Button kind="plain" onClick={() => close()}>Cancel</Button>
            <Button onClick={() => { onPick(pick); close() }}>Set time</Button>
          </div>
        </>
      )}
    </Sheet>
  )
}

/** Any focus length from one minute to 9 hours 59 minutes. */
export function LengthSheet({ value, onPick, onClose }: { value: number; onPick: (minutes: number) => void; onClose: () => void }) {
  const [hours, setHours] = useState(String(Math.floor(value / 60)))
  const [mins, setMins] = useState(String(value % 60).padStart(2, '0'))
  const [tried, setTried] = useState(false)
  const total = Number(hours) * 60 + Number(mins)
  const error = Number(mins) > 59 ? 'Minutes go up to 59. Use hours for longer.' : total < 1 ? 'Choose at least 1 minute.' : ''
  const move = (by: number) => {
    const next = stepLength(total, by)
    setHours(String(Math.floor(next / 60)))
    setMins(String(next % 60).padStart(2, '0'))
  }
  const parts = [
    { name: 'Hours', one: '1 hour', by: 60, text: hours, set: setHours, max: 1 },
    { name: 'Minutes', one: '5 minutes', by: 5, text: mins, set: setMins, max: 2 },
  ]
  return (
    <Sheet eyebrow="Custom timer" title="Set your length" hideClose onClose={onClose}>
      {(close) => (
        <form
          noValidate className="length"
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!error) close(() => onPick(total))
          }}
        >
          <div className="pair">
            {parts.map((p) => (
              <div key={p.name} role="group" aria-label={p.name}>
                <label htmlFor={`length-${p.name}`}>{p.name}</label>
                <div className="stepper">
                  <button type="button" aria-label={`${p.one} less`} onClick={() => move(-p.by)}><Icon name="minus" /></button>
                  <input
                    id={`length-${p.name}`} inputMode="numeric" autoComplete="off" maxLength={p.max} value={p.text}
                    aria-invalid={tried && !!error} aria-describedby={tried && error ? 'length-error' : undefined}
                    onFocus={(e) => e.target.select()} onChange={(e) => p.set(e.target.value.replace(/\D/g, ''))}
                    onBlur={() => p.set(p.text.padStart(p.max, '0'))}
                  />
                  <button type="button" aria-label={`${p.one} more`} onClick={() => move(p.by)}><Icon name="plus" /></button>
                </div>
              </div>
            ))}
          </div>
          {tried && error && <p className="error" id="length-error" role="alert">{error}</p>}
          <div className="pair">
            <Button kind="plain" onClick={() => close()}>Cancel</Button>
            <Button type="submit">Start timer</Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
