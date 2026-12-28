import { useState } from 'react'
import { addDays, clock, dayDate, daysBetween, durationText, longDate, today, weekStart, weekday, weekdayName } from '../dates'
import { Icon } from '../icons'
import { factsOf, iconFor, joinWords, noteReminderAt, occursOn, pct, repeatText, routineStats, stepMinutes, uid } from '../logic'
import { useNav } from '../nav'
import { DateSheet, LengthSheet, TimeSheet } from '../pickers'
import { startTimer, toggleRoutine, update, useStore } from '../store'
import type { DateStr, DayPart, Picture, Reminder, Repeat, Routine, RoutineStep, TimeStr, Tone } from '../types'
import {
  AddLine, Badge, Bar, Button, Card, Check, ChoiceSheet, Circle, Confirm, Empty, Field, Options, PickField, Row, RowCard, Screen, Section,
  Stats, Steps, Success, Swatches, Tabs, Toggle, clearDraft, cx, useDraft,
} from '../ui'
import { Missing } from './home'
import { PictureSheet } from './journal'

const PARTS: { id: DayPart; label: string; icon: string }[] = [
  { id: 'morning', label: 'Morning', icon: 'sunrise' }, { id: 'afternoon', label: 'Afternoon', icon: 'sun' }, { id: 'evening', label: 'Evening', icon: 'moon' },
]
const REPEATS: { id: Repeat; label: string }[] = [{ id: 'daily', label: 'Daily' }, { id: 'weekly', label: 'Weekly' }, { id: 'once', label: 'Once' }]
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function Plan() {
  const nav = useNav()
  const view = (nav.route.view ?? 'routine') as 'routine' | 'timer' | 'reminder'
  return (
    <Screen
      title="Plan" back={false} tab="plan"
      action={view === 'reminder'
        ? <Button compact onClick={() => nav.push({ name: 'new-reminder' })}>Add reminder</Button>
        : <Button compact onClick={() => nav.push({ name: 'new-routine', view: '1' })}>Add routine</Button>}
    >
      <Tabs
        label="Plan sections" value={view} onChange={(v) => nav.replace({ name: 'plan', view: v })}
        options={[{ id: 'routine', label: 'Routine' }, { id: 'timer', label: 'Timer' }, { id: 'reminder', label: 'Reminder' }]}
      />
      {view === 'routine' ? <Routines /> : view === 'timer' ? <Timers /> : <Reminders />}
    </Screen>
  )
}

function Routines() {
  const { routines } = useStore()
  const nav = useNav()
  const now = today()
  const due = routines.filter((r) => occursOn(r, now))
  const done = due.filter((r) => r.doneDates.includes(now)).length
  const percent = pct(done, due.length)
  if (!routines.length)
    return <Empty title="No routines yet" text="Set up a habit once and repeat it on the days that fit."><Button onClick={() => nav.push({ name: 'new-routine', view: '1' })}>Add routine</Button></Empty>
  return (
    <>
      <Card className="progress">
        <div className="between"><h2>Today’s routines</h2><span className="c-blue">{percent}%</span></div>
        <Bar value={percent} label="Today’s routines" />
        <div className="between soft"><span>{done} of {due.length} done</span><span>{due.length - done} remaining</span></div>
      </Card>
      {PARTS.map((p) => {
        const list = routines.filter((r) => r.part === p.id).sort((a, b) => a.time.localeCompare(b.time))
        return list.length > 0 && (
          <Section key={p.id} title={p.label}>
            <Card className="rows checks">
              {list.map((r) => {
                const on = r.doneDates.includes(now)
                return (
                  <div className="row" key={r.id}>
                    <button className="row-main" onClick={() => nav.push({ name: 'routine', id: r.id })}>
                      <Circle icon={r.icon} tone={r.tone} />
                      <span className="row-text"><strong><span className={cx('strike', on && 'on')}>{r.name}</span></strong><span>{repeatText(r)}</span></span>
                    </button>
                    {occursOn(r, now)
                      ? <Check on={on} label={`${r.name}, ${p.label.toLowerCase()}, done today`} onChange={(v) => toggleRoutine(r.id, v)} />
                      : <span className="not-today">Not today</span>}
                  </div>
                )
              })}
            </Card>
          </Section>
        )
      })}
    </>
  )
}

function Timers() {
  const { customMinutes } = useStore()
  const nav = useNav()
  const [custom, setCustom] = useState(false)
  const start = (min: number) => { startTimer('focus', '', min * 60); nav.push({ name: 'timer' }) }
  const play = <span className="c-teal"><Icon name="play" /></span>
  return (
    <>
      <Card className="focus-card">
        <span className="big-circle t-green"><Icon name="stopwatch" size={26} /></span>
        <h2>Focus timer</h2>
        <p className="soft">Pick a length and put your phone away.</p>
      </Card>
      <Section title="How long?">
        <RowCard icon="sun" tone="orange" title="5 minutes" text="A quick start" end={play} onClick={() => start(5)} />
        <RowCard icon="clock" tone="blue" title="25 minutes" text="One focused block" end={play} onClick={() => start(25)} />
        <RowCard icon="hourglass" tone="purple" title="1 hour" text="Deep work" end={play} onClick={() => start(60)} />
        <RowCard icon="sliders" tone="teal" title="Custom" text="Set your own length" onClick={() => setCustom(true)} />
      </Section>
      {custom && (
        <LengthSheet
          value={customMinutes} onClose={() => setCustom(false)}
          onPick={(min) => { update((s) => { s.customMinutes = min }); start(min) }}
        />
      )}
    </>
  )
}

/* ---------- Reminders ---------- */

/** The next day a reminder will ring, or its own date when it is over. */
function nextDate(r: Reminder): DateStr {
  if (r.repeat === 'once' || r.date >= today()) return r.date
  if (r.repeat === 'daily') return today()
  return addDays(today(), (weekday(r.date) - weekday(today()) + 7) % 7)
}

function Reminders() {
  const s = useStore()
  const nav = useNav()
  const items = [
    ...s.reminders.map((r) => ({
      id: r.id, date: nextDate(r), time: r.time, title: r.title, icon: r.icon, tone: r.tone, on: r.on, extra: r.repeat === 'daily' ? ', every day' : r.repeat === 'weekly' ? ', every week' : '',
      open: () => nav.push({ name: 'reminder', id: r.id }),
      set: (v: boolean) => update((d) => { d.reminders.find((x) => x.id === r.id)!.on = v }),
    })),
    ...s.notes.flatMap((n) => {
      const f = factsOf(n)
      if (!f.date || f.date <= today()) return []
      const at = noteReminderAt(f.date)
      return [{
        id: n.id, date: at.date, time: at.time, title: n.title, icon: 'calendar3', tone: 'blue' as Tone, on: n.remind, extra: '',
        open: () => nav.push({ name: 'note', id: n.id }), set: (v: boolean) => update((d) => { d.notes.find((x) => x.id === n.id)!.remind = v }),
      }]
    }),
  ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const groups: [string, (n: number) => boolean][] = [
    ['Today', (n) => n === 0], ['This week', (n) => n > 0 && n < 7], ['Later', (n) => n >= 7], ['Earlier', (n) => n < 0],
  ]
  if (!items.length)
    return <Empty title="No reminders yet" text="Get a nudge at the right time."><Button onClick={() => nav.push({ name: 'new-reminder' })}>Add reminder</Button></Empty>
  return (
    <>
      {groups.map(([title, fits]) => {
        const list = items.filter((i) => fits(daysBetween(today(), i.date)))
        return list.length > 0 && (
          <Section key={title} title={title}>
            {list.map((i) => (
              <Card key={i.id} className="rows">
                <Row
                  icon={i.icon} tone={i.tone} title={i.title} onClick={i.open}
                  text={`${title === 'Today' ? '' : title === 'This week' ? `${weekdayName(i.date)}, ` : `${dayDate(i.date)}, `}${clock(i.time)}${i.extra}`}
                  end={<Toggle on={i.on} label={`${i.title} reminder`} onChange={i.set} />}
                />
              </Card>
            ))}
          </Section>
        )
      })}
      <p className="hint">Reminders appear while PlanPerfect is open on this device.</p>
    </>
  )
}

export function ReminderForm() {
  const nav = useNav()
  const r = useStore().reminders.find((x) => x.id === nav.route.id)
  const key = `reminder-${nav.route.id ?? 'new'}`
  const [d, set] = useDraft<{ title: string; date: DateStr | null; time: TimeStr | null; repeat: Repeat }>(key, () => ({
    title: r?.title ?? '', date: r?.date ?? null, time: r?.time ?? null, repeat: r?.repeat ?? 'once',
  }))
  const [picking, setPicking] = useState<'date' | 'time' | null>(null)
  const [tried, setTried] = useState(false)
  const [asking, setAsking] = useState(false)
  if (nav.route.id && !r) return <Missing />
  const leave = () => { clearDraft(key); nav.back() }
  const save = () => {
    if (!d.title.trim() || !d.date || !d.time) return setTried(true)
    const id = r?.id ?? uid()
    const values = { title: d.title.trim(), date: d.date, time: d.time, repeat: d.repeat }
    update((s) => {
      if (r) Object.assign(s.reminders.find((x) => x.id === id)!, values)
      else s.reminders.push({ id, ...values, on: true, ...iconFor(values.title, 'bell-fill', 'purple') })
      s.alerted = s.alerted.filter((k) => !k.startsWith(id))
    })
    clearDraft(key)
    if (r) nav.back()
    else nav.replace({ name: 'reminder-saved', id }, 'push')
  }
  return (
    <Screen title={r ? 'Edit reminder' : 'New reminder'} onBack={r ? leave : undefined} footer={<Button onClick={save}>{r ? 'Save changes' : 'Save reminder'}</Button>}>
      <Card className="form">
        <Field label="Remind me to" value={d.title} onChange={(title) => set({ title })} placeholder="What should we remind you of?" maxLength={80} error={tried && !d.title.trim() ? 'Write what to remind you of.' : ''} />
        <PickField label="Date" icon="calendar3" value={d.date ? longDate(d.date) : ''} placeholder="Choose a date" onClick={() => setPicking('date')} error={tried && !d.date ? 'Choose a date.' : ''} />
        <PickField label="Time" icon="clock" value={d.time ? clock(d.time) : ''} placeholder="Choose a time" onClick={() => setPicking('time')} error={tried && !d.time ? 'Choose a time.' : ''} />
        <Options label="Repeat" value={d.repeat} onChange={(repeat) => set({ repeat })} options={REPEATS} />
      </Card>
      {r && <RowCard icon="trash" tone="red" title="Delete reminder" text="Remove it from your plan" onClick={() => setAsking(true)} />}
      {picking === 'date' && <DateSheet label="Date" value={d.date} min={r ? undefined : today()} onPick={(date) => set({ date })} onClose={() => setPicking(null)} />}
      {picking === 'time' && <TimeSheet label="Time" value={d.time} onPick={(time) => set({ time })} onClose={() => setPicking(null)} />}
      {asking && r && (
        <Confirm title="Delete this reminder?" text={`“${r.title}” will be removed. You can’t undo this.`} yes="Delete reminder" no="Keep reminder" onClose={() => setAsking(false)}
          onYes={() => { leave(); update((s) => { s.reminders = s.reminders.filter((x) => x.id !== r.id) }) }} />
      )}
    </Screen>
  )
}

export function ReminderSaved() {
  const nav = useNav()
  const r = useStore().reminders.find((x) => x.id === nav.route.id)
  if (!r) return <Missing />
  return (
    <Success
      bar="Saved" title="Reminder saved" text={<>{r.title}<br />{longDate(r.date)}<br />{clock(r.time)}</>}
      footer={
        <>
          <Button onClick={() => nav.reset({ name: 'plan', view: 'reminder' })}>View reminders</Button>
          <Button kind="plain" onClick={() => nav.replace({ name: 'new-reminder' }, 'push')}>Add another reminder</Button>
        </>
      }
    />
  )
}

/* ---------- Create and change a routine ---------- */

interface RoutineDraft {
  name: string
  description: string
  part: DayPart
  steps: RoutineStep[]
  repeat: Repeat
  days: number[]
  start: DateStr
  time: TimeStr
  /** Null means the sub-tasks added together. */
  duration: number | null
  remind: boolean
  repeatUntilDone: boolean
  note: string
  picture: Picture | null
  color: string
}

const PART_TIME: Record<DayPart, TimeStr> = { morning: '08:00', afternoon: '13:00', evening: '19:00' }
const COLORS: { name: string; hex: string; tone: Tone }[] = [
  { name: 'Blue', hex: '#3d61c7', tone: 'blue' }, { name: 'Purple', hex: '#7e22ce', tone: 'purple' }, { name: 'Green', hex: '#15803d', tone: 'green' },
  { name: 'Red', hex: '#b91c1c', tone: 'red' }, { name: 'Orange', hex: '#9a3412', tone: 'orange' }, { name: 'Teal', hex: '#0e5f5f', tone: 'teal' },
]
const blankRoutine = (): RoutineDraft => ({
  name: '', description: '', part: 'morning', steps: [], repeat: 'daily', days: [], start: today(), time: PART_TIME.morning, duration: null,
  remind: true, repeatUntilDone: false, note: '', picture: null, color: '#7e22ce',
})
const totalMinutes = (d: RoutineDraft) => d.duration ?? (stepMinutes(d) || 30)
const daysError = (d: RoutineDraft) => (d.repeat === 'weekly' && !d.days.length ? 'Choose at least one day.' : '')

type FormPart = { d: RoutineDraft; set: (p: Partial<RoutineDraft>) => void; tried: boolean }

function RoutineDetails({ d, set, tried }: FormPart) {
  const [timing, setTiming] = useState<string | null>(null)
  const step = d.steps.find((x) => x.id === timing)
  return (
    <>
      <Card className="form">
        <Field label="Routine name" value={d.name} onChange={(name) => set({ name })} placeholder="What do you want to repeat?" maxLength={60} error={tried && !d.name.trim() ? 'Give the routine a name.' : ''} />
        <Field label="Description" rows={3} value={d.description} onChange={(description) => set({ description })} placeholder="What is it about?" maxLength={200} />
        <Options label="Time of day" value={d.part} options={PARTS} onChange={(part) => set(d.time === PART_TIME[d.part] ? { part, time: PART_TIME[part] } : { part })} />
      </Card>
      <Card className="stack">
        <div className="between"><h2 className="h-small">Sub-tasks</h2><span className="soft">{d.steps.length ? durationWords(stepMinutes(d)) : 'Optional'}</span></div>
        {d.steps.map((x) => (
          <div className="between item" key={x.id}>
            <strong>{x.text}</strong>
            <span>
              <button type="button" className="link quiet" aria-label={`${x.minutes} minutes for ${x.text}. Change`} onClick={() => setTiming(x.id)}>{x.minutes} min</button>
              <button type="button" className="icon-btn" aria-label={`Remove ${x.text}`} onClick={() => set({ steps: d.steps.filter((y) => y.id !== x.id) })}><Icon name="x" size={14} /></button>
            </span>
          </div>
        ))}
        <AddLine label="Add a sub-task" placeholder="What else is part of it?" onAdd={(text) => set({ steps: [...d.steps, { id: uid(), text, minutes: 10 }] })} />
      </Card>
      {step && (
        <ChoiceSheet
          title="How long does it take?" value={step.minutes} onClose={() => setTiming(null)} options={[1, 2, 5, 10, 15, 20, 30, 45, 60, 90].map((id) => ({ id, label: `${id} min` }))}
          onPick={(minutes) => set({ steps: d.steps.map((x) => (x.id === step.id ? { ...x, minutes } : x)) })}
        />
      )}
    </>
  )
}

const durationWords = (min: number) => (min % 30 && min > 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : durationText(min))

function RoutineSchedule({ d, set, tried }: FormPart) {
  const [picking, setPicking] = useState<'date' | 'time' | 'duration' | null>(null)
  const total = totalMinutes(d)
  const lengths = [...new Set([5, 10, 15, 30, 45, 60, 90, 120, 180, total])].sort((a, b) => a - b)
  const toggle = (i: number) => set({ days: d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i] })
  return (
    <Card className="form">
      <Options label="Repeat" value={d.repeat} onChange={(repeat) => set({ repeat })} options={REPEATS} />
      {d.repeat === 'weekly' && (
        <fieldset className="field">
          <legend>Repeat on</legend>
          <div className="days">
            {DAYS.map((x, i) => <button type="button" key={x} className={cx(d.days.includes(i) && 'on')} aria-pressed={d.days.includes(i)} aria-label={DAY_NAMES[i]} onClick={() => toggle(i)}>{x}</button>)}
          </div>
          {tried && daysError(d) ? <p className="error" role="alert">{daysError(d)}</p> : <p className="hint">Choose one or more days</p>}
        </fieldset>
      )}
      <PickField label={d.repeat === 'once' ? 'Date' : 'Start date'} icon="calendar3" value={longDate(d.start)} placeholder="Choose a date" onClick={() => setPicking('date')} />
      <div className="pair">
        <PickField label="Start time" value={clock(d.time)} placeholder="Choose a time" onClick={() => setPicking('time')} />
        <PickField label="Duration" value={durationWords(total)} placeholder="Choose" onClick={() => setPicking('duration')} />
      </div>
      {picking === 'date' && <DateSheet label="Start date" value={d.start} onPick={(start) => set({ start })} onClose={() => setPicking(null)} />}
      {picking === 'time' && <TimeSheet label="Start time" value={d.time} onPick={(time) => set({ time })} onClose={() => setPicking(null)} />}
      {picking === 'duration' && <ChoiceSheet title="Duration" value={total} options={lengths.map((id) => ({ id, label: durationWords(id) }))} onPick={(duration) => set({ duration })} onClose={() => setPicking(null)} />}
    </Card>
  )
}

function RoutineExtras({ d, set }: FormPart) {
  const [picking, setPicking] = useState(false)
  return (
    <>
      <Card className="rows">
        <h2 className="h-small">Reminders</h2>
        <Row icon="bell-fill" tone="purple" title="Remind me" text="15 minutes before" end={<Toggle label="Remind me" on={d.remind} onChange={(remind) => set({ remind })} />} />
        <Row icon="repeat" tone="blue" title="Repeat until done" text="Every 5 minutes" end={<Toggle label="Repeat until done" on={d.repeatUntilDone} onChange={(repeatUntilDone) => set({ repeatUntilDone })} />} />
      </Card>
      <Card className="form">
        <div className="between"><h2 className="h-small">Extras</h2><span className="soft">Optional</span></div>
        <Field label="Note" value={d.note} onChange={(note) => set({ note })} placeholder="Anything to remember?" maxLength={120} />
        {d.picture && <img className="wide-pic" src={d.picture.src} alt={d.picture.alt} />}
        {d.picture ? <Button kind="plain" onClick={() => set({ picture: null })}>Remove image</Button> : <Button kind="plain" icon="image" onClick={() => setPicking(true)}>Upload image</Button>}
        <Swatches label="Color" value={d.color} colors={COLORS} onChange={(color) => set({ color })} />
      </Card>
      {picking && <PictureSheet onAdd={(picture) => set({ picture })} onClose={() => setPicking(false)} />}
    </>
  )
}

/** Turns the form into the fields of a saved routine. */
function finished(d: RoutineDraft) {
  return {
    ...d, name: d.name.trim(), description: d.description.trim(), note: d.note.trim(), duration: totalMinutes(d),
    days: d.repeat === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : d.repeat === 'once' ? [weekday(d.start)] : [...d.days].sort(),
    icon: iconFor(d.name, PARTS.find((p) => p.id === d.part)!.icon, 'gray').icon,
    tone: COLORS.find((c) => c.hex === d.color)?.tone ?? 'teal',
  }
}

export function NewRoutine() {
  const nav = useNav()
  const step = Number(nav.route.view ?? 1)
  const [d, set] = useDraft('routine', blankRoutine)
  const [tried, setTried] = useState(false)
  const next = () => {
    if ((step === 1 && !d.name.trim()) || (step === 2 && daysError(d))) return setTried(true)
    if (step < 3) return nav.push({ name: 'new-routine', view: String(step + 1) })
    const id = uid()
    update((s) => { s.routines.push({ id, ...finished(d), doneDates: [] }) })
    clearDraft('routine')
    nav.reset({ name: 'plan' }, { name: 'routine-saved', id })
  }
  const props = { d, set, tried }
  return (
    <Screen
      title="Create routine"
      footer={step === 1 ? <Button onClick={next}>Next</Button> : <div className="pair"><Button kind="teal" onClick={nav.back}>Back</Button><Button onClick={next}>{step === 3 ? 'Save routine' : 'Next'}</Button></div>}
    >
      <Steps name={['Details', 'Schedule', 'Reminders and extras'][step - 1]} step={step} of={3} />
      {step === 1 ? <RoutineDetails {...props} /> : step === 2 ? <RoutineSchedule {...props} /> : <RoutineExtras {...props} />}
    </Screen>
  )
}

export function RoutineSaved() {
  const nav = useNav()
  const r = useStore().routines.find((x) => x.id === nav.route.id)
  if (!r) return <Missing />
  return (
    <Success
      bar="Saved" title="Routine saved" text="You have successfully saved your routine"
      footer={
        <>
          <Button onClick={() => nav.reset({ name: 'plan' })}>See it in the plan</Button>
          <Button kind="plain" onClick={() => nav.replace({ name: 'new-routine', view: '1' }, 'push')}>Create another routine</Button>
        </>
      }
    >
      <Card className="stack">
        <h2 className="h-mid">{r.name}</h2>
        {r.description && <p className="soft">{r.description}</p>}
        <div className="facts">
          <div><span>Repeats</span><strong>{repeatText(r, true)}</strong></div>
          <div><span>Time</span><strong>{durationWords(r.duration)}, starting at {clock(r.time)}</strong></div>
        </div>
        <Badge tone="purple">{PARTS.find((p) => p.id === r.part)!.label}</Badge>
      </Card>
    </Success>
  )
}

export function RoutineScreen() {
  const nav = useNav()
  const s = useStore()
  const r = s.routines.find((x) => x.id === nav.route.id)
  if (!r) return <Missing />
  const now = today()
  const st = routineStats(r)
  const start = weekStart(now)
  const isDone = r.doneDates.includes(now)
  const isToday = occursOn(r, now)
  const doneDays = DAYS.map((_, i) => addDays(start, i)).filter((d) => d < now && r.doneDates.includes(d)).map((d) => weekdayName(d))
  const running = s.timer?.kind === 'routine' && s.timer.refId === r.id
  return (
    <Screen
      title={r.name}
      footer={
        <div className="pair">
          <Button kind="plain" onClick={() => nav.push({ name: 'edit-routine', id: r.id })}>Edit</Button>
          <Button onClick={() => { if (!running) startTimer('routine', r.id, r.duration * 60); nav.push({ name: 'timer' }) }}>{running ? 'Open timer' : 'Start now'}</Button>
        </div>
      }
    >
      <Stats items={[
        { value: st.streak, label: 'In a row', tone: 'blue' }, { value: st.thisMonth, label: 'This month', tone: 'green' }, { value: `${st.rate}%`, label: 'Kept up', tone: 'purple' },
      ]} />
      <Card className="stack">
        <h2 className="h-small">This week</h2>
        <ol className="week">
          {DAYS.map((x, i) => {
            const d = addDays(start, i)
            const done = r.doneDates.includes(d)
            const due = occursOn(r, d)
            return (
              <li key={x}>
                <span aria-hidden="true">{x}</span>
                <i className={cx(done && 'done', !done && d === now && due && 'now', !done && due && d > now && 'due')}>
                  {done ? <Icon name="check" size={16} /> : due && d >= now && <Icon name="clock" size={16} />}
                  <span className="sr">{DAY_NAMES[i]}: {done ? 'done' : due ? (d < now ? 'missed' : 'planned') : 'free'}</span>
                </i>
              </li>
            )
          })}
        </ol>
        <p className="soft">
          {doneDays.length > 0 && `${joinWords(doneDays)} ${doneDays.length > 1 ? 'are' : 'is'} done. `}
          {isDone ? 'Today is done too.' : isToday ? `Today’s starts at ${clock(r.time)}.` : `${repeatText(r)} at ${clock(r.time)}.`}
        </p>
        {isToday && <Button kind="teal" onClick={() => toggleRoutine(r.id)}>{isDone ? 'Mark as not done' : 'Mark as done'}</Button>}
      </Card>
      {(r.description || r.note || r.picture) && (
        <Card className="stack">
          <h2 className="h-small">About</h2>
          {r.description && <p>{r.description}</p>}
          {r.note && <p className="soft">{r.note}</p>}
          {r.picture && <img className="wide-pic" src={r.picture.src} alt={r.picture.alt} />}
        </Card>
      )}
      {r.steps.length > 0 && (
        <Card className="stack">
          <div className="between"><h2 className="h-small">Sub-tasks</h2><span className="c-blue">{durationWords(r.duration)}</span></div>
          {r.steps.map((x) => <div className="between item" key={x.id}><strong>{x.text}</strong><span className="soft">{x.minutes} min</span></div>)}
        </Card>
      )}
    </Screen>
  )
}

export function EditRoutine() {
  const nav = useNav()
  const r = useStore().routines.find((x) => x.id === nav.route.id)
  const key = `routine-${nav.route.id}`
  const [d, set] = useDraft<RoutineDraft>(key, () => {
    if (!r) return blankRoutine()
    const { name, description, part, steps, repeat, days, start, time, duration, remind, repeatUntilDone, note, picture, color } = r
    return { name, description, part, steps, repeat, days: repeat === 'weekly' ? days : [], start, time, duration, remind, repeatUntilDone, note, picture, color }
  })
  const [tried, setTried] = useState(false)
  const [asking, setAsking] = useState(false)
  if (!r) return <Missing />
  const leave = () => { clearDraft(key); nav.back() }
  const save = () => {
    if (!d.name.trim() || daysError(d)) return setTried(true)
    const f: Partial<Routine> = finished(d)
    // Keep the original look unless the name or the color changed.
    if (d.name.trim() === r.name) delete f.icon
    if (d.color === r.color) delete f.tone
    update((s) => { Object.assign(s.routines.find((x) => x.id === r.id)!, f) })
    leave()
  }
  const props = { d, set, tried }
  return (
    <Screen title="Edit routine" onBack={leave} footer={<Button onClick={save}>Save changes</Button>}>
      <RoutineDetails {...props} />
      <RoutineSchedule {...props} />
      <RoutineExtras {...props} />
      <RowCard icon="trash" tone="red" title="Delete routine" text="Removes its history too" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm title="Delete this routine?" text={`“${r.name}” and its history will be removed. You can’t undo this.`} yes="Delete routine" no="Keep routine" onClose={() => setAsking(false)}
          onYes={() => {
            clearDraft(key)
            nav.reset({ name: 'plan' })
            update((s) => { s.routines = s.routines.filter((x) => x.id !== r.id); if (s.timer?.refId === r.id) s.timer = null })
          }} />
      )}
    </Screen>
  )
}
