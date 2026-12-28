import {
  useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons'
import { cap, elapsed, priorityTone, projectProgress } from './logic'
import { scrolls, useBackCloses, useNav, type Tab, type To } from './nav'
import type { Priority, Project, State, Task, Timer, Tone } from './types'
import { useStore } from './store'
import { dueWord, hms, shortDate } from './dates'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Screens ---------- */

const TABS: { id: Tab | 'create'; label: string; icon: string; active: string }[] = [
  { id: 'home', label: 'Home', icon: 'home', active: 'home-fill' },
  { id: 'plan', label: 'Plan', icon: 'plan', active: 'plan-fill' },
  { id: 'create', label: 'Create', icon: 'create', active: 'create' },
  { id: 'journal', label: 'Journal', icon: 'book', active: 'book-fill' },
  { id: 'resources', label: 'Resources', icon: 'people', active: 'people-fill' },
]

function TabBar({ tab }: { tab: Tab }) {
  const nav = useNav()
  const [creating, setCreating] = useState(false)
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={cx('tab-item', t.id === tab && 'on')}
          aria-current={t.id === tab ? 'page' : undefined}
          aria-haspopup={t.id === 'create' ? 'dialog' : undefined}
          onClick={() => (t.id === 'create' ? setCreating(true) : nav.reset({ name: t.id }))}
        >
          <Icon name={t.id === tab ? t.active : t.icon} size={24} />
          <span>{t.label}</span>
        </button>
      ))}
      {creating && <CreateMenu onClose={() => setCreating(false)} />}
    </nav>
  )
}

const CREATE: { title: string; text: string; icon: string; tone: Tone; to: To }[] = [
  { title: 'Project', text: 'Plan a goal with tasks and dates', icon: 'folder', tone: 'blue', to: { name: 'new-project', view: '1' } },
  { title: 'Task', text: 'Add one thing to do', icon: 'check-square', tone: 'green', to: { name: 'new-task' } },
  { title: 'Note', text: 'Write something down', icon: 'journal', tone: 'purple', to: { name: 'new-note' } },
  { title: 'Routine', text: 'Repeat a habit on set days', icon: 'repeat', tone: 'orange', to: { name: 'new-routine', view: '1' } },
  { title: 'Reminder', text: 'Get a nudge at the right time', icon: 'bell', tone: 'red', to: { name: 'new-reminder' } },
]

export function CreateMenu({ onClose }: { onClose: () => void }) {
  const nav = useNav()
  return (
    <Sheet title="What do you want to create?" onClose={onClose}>
      {(close) =>
        CREATE.map((c) => (
          <SheetRow key={c.title} {...c} onClick={() => close(() => nav.push(c.to))} chevron />
        ))
      }
    </Sheet>
  )
}

export function Screen({
  title, back = true, onBack, action, tab, footer, header, children, className,
}: {
  title?: string
  back?: boolean
  onBack?: () => void
  action?: ReactNode
  tab?: Tab
  footer?: ReactNode
  /** Replaces the standard title bar. */
  header?: ReactNode
  children: ReactNode
  className?: string
}) {
  const nav = useNav()
  const main = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const { key } = nav.route

  useLayoutEffect(() => {
    const el = main.current!
    el.scrollTop = scrolls.get(key) ?? 0
    // Tells screen readers that a new screen opened.
    if (document.body.dataset.started)
      root.current!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
    document.body.dataset.started = '1'
  }, [key])

  return (
    <div className={cx('screen', className)} data-motion={nav.motion} ref={root}>
      {header ?? (
        <header className="appbar">
          {back && (
            <button className="icon-btn" aria-label="Back" onClick={onBack ?? nav.back}>
              <Icon name="back" size={22} />
            </button>
          )}
          <h1 tabIndex={-1}>{title}</h1>
          {action}
        </header>
      )}
      <main ref={main} tabIndex={className === 'bare' ? 0 : undefined} onScroll={(e) => scrolls.set(key, e.currentTarget.scrollTop)}>
        <div className="content">{children}</div>
      </main>
      {footer && <div className="footer">{footer}</div>}
      {tab && <TimerChip />}
      {tab && <TabBar tab={tab} />}
    </div>
  )
}

/** The time left (or collected), updated every quarter second. */
export function useTick(active: boolean) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => tick((n) => n + 1), 250)
    return () => clearInterval(t)
  }, [active])
}

export const timerSeconds = (t: Timer) => (t.total === null ? elapsed(t) : Math.ceil(t.total - elapsed(t)))

export function timerName(s: State, t: Timer) {
  if (t.kind === 'focus') return 'Focus time'
  const list: { id: string; name?: string; title?: string }[] = t.kind === 'task' ? s.tasks : s.routines
  const x = list.find((i) => i.id === t.refId)
  return x?.title ?? x?.name ?? 'Timer'
}

function TimerChip() {
  const s = useStore()
  const nav = useNav()
  useTick(!!s.timer?.startedAt)
  if (!s.timer || nav.route.name === 'timer') return null
  return (
    <button className="timer-chip" onClick={() => nav.push({ name: 'timer' })}>
      <Icon name="stopwatch" />
      <span>{timerName(s, s.timer)}</span>
      <b>{hms(timerSeconds(s.timer))}</b>
    </button>
  )
}

/* ---------- Buttons ---------- */

export function Button({
  kind = 'primary', children, onClick, disabled, type = 'button', icon, compact,
}: {
  kind?: 'primary' | 'teal' | 'plain' | 'danger'
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  type?: 'button' | 'submit'
  icon?: string
  compact?: boolean
}) {
  return (
    <button type={type} className={cx('btn', kind, compact && 'compact')} onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

export const LinkButton = ({ children, onClick, label }: { children: ReactNode; onClick: () => void; label?: string }) => (
  <button type="button" className="link" onClick={onClick} aria-label={label}>
    {children}
  </button>
)

/* ---------- Small pieces ---------- */

export const Circle = ({ icon, tone, size = 19 }: { icon: string; tone: Tone; size?: number }) => (
  <span className={cx('circle', `t-${tone}`)}>
    <Icon name={icon} size={size} />
  </span>
)

export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={cx('badge', `t-${tone}`)}>{children}</span>
)
export const PriorityBadge = ({ priority }: { priority: Priority }) => (
  <Badge tone={priorityTone[priority]}>{cap(priority)} Priority</Badge>
)

export const Card = ({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) => (
  <section className={cx('card', className)} style={style}>{children}</section>
)

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${value}%` }} />
    </div>
  )
}

export function Stats({ items }: { items: { value: ReactNode; label: string; tone: Tone; onClick?: () => void }[] }) {
  return (
    <div className="stats">
      {items.map((s) => {
        const body = (
          <>
            <b className={`c-${s.tone}`}>{s.value}</b>
            <span>{s.label}</span>
          </>
        )
        return s.onClick ? (
          <button key={s.label} className="card stat" onClick={s.onClick}>{body}</button>
        ) : (
          <div key={s.label} className="card stat">{body}</div>
        )
      })}
    </div>
  )
}

export function Tabs<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { id: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A white card row that opens something. */
export function RowCard({ icon, tone, title, text, onClick, end }: {
  icon: string
  tone: Tone
  title: string
  text?: string
  onClick: () => void
  end?: ReactNode
}) {
  return (
    <button className="card row-card" onClick={onClick}>
      <Circle icon={icon} tone={tone} />
      <span className="row-text">
        <strong>{title}</strong>
        {text && <span>{text}</span>}
      </span>
      {end ?? <Icon name="right" size={16} />}
    </button>
  )
}

/** A row inside a card, with something to tap at the end. */
export function Row({ icon, tone, title, text, end, onClick }: {
  icon: string
  tone: Tone
  title: string
  text?: ReactNode
  end?: ReactNode
  onClick?: () => void
}) {
  const body = (
    <>
      <Circle icon={icon} tone={tone} />
      <span className="row-text">
        <strong>{title}</strong>
        {text && <span>{text}</span>}
      </span>
    </>
  )
  return (
    <div className="row">
      {onClick ? <button className="row-main" onClick={onClick}>{body}</button> : <div className="row-main">{body}</div>}
      {end}
    </div>
  )
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Card className="empty">
      <strong>{title}</strong>
      <p>{text}</p>
      {children}
    </Card>
  )
}

/* ---------- Choices ---------- */

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="toggle" disabled={disabled} onClick={() => onChange(!on)}>
      <span className="knob">{on && <Icon name="check" size={13} />}</span>
    </button>
  )
}

export function Check({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} className="check" onClick={() => onChange(!on)}>
      <span>{on && <Icon name="check-lg" size={15} />}</span>
    </button>
  )
}

export function CheckRow({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} className="check-row" onClick={() => onChange(!on)}>
      <span className="box">{on && <Icon name="check-lg" size={15} />}</span>
      <span><span className={cx('strike', on && 'on')}>{children}</span></span>
    </button>
  )
}

export function Options<T extends string>({ label, value, options, onChange, look = 'teal', hideLabel }: {
  label: string
  value: T | null
  options: { id: T; label: string; icon?: string; text?: string }[]
  onChange: (v: T) => void
  /** `teal` fills the choice, `tint` uses each option's own color, `radio` adds a round marker. */
  look?: 'teal' | 'tint' | 'radio'
  hideLabel?: boolean
}) {
  const name = useId()
  return (
    <fieldset className="field">
      <legend className={cx(hideLabel && 'sr')}>{label}</legend>
      <div className={cx('options', look)}>
        {options.map((o) => (
          <label key={o.id} className={cx('option', `o-${o.id}`, value === o.id && 'on')}>
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
            {look === 'radio' ? (
              <span className="dot">{value === o.id && <Icon name="check" size={12} />}</span>
            ) : value === o.id ? (
              <Icon name="check" size={o.icon ? 18 : 15} />
            ) : (
              o.icon && <Icon name={o.icon} size={18} />
            )}
            <span>
              {o.label}
              {o.text && <small>{o.text}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const PRIORITIES = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
] as const satisfies { id: Priority; label: string }[]

export function Swatches({ value, onChange, colors, label }: {
  value: string
  onChange: (hex: string) => void
  colors: { name: string; hex: string }[]
  label: string
}) {
  const name = useId()
  const current = colors.find((c) => c.hex === value)?.name
  return (
    <fieldset className="field">
      <legend>{label}{current && `: ${current}`}</legend>
      <div className="swatches">
        {colors.map((c) => (
          <label key={c.hex} className={cx(value === c.hex && 'on')} style={{ '--c': c.hex } as CSSProperties}>
            <input type="radio" name={name} aria-label={c.name} checked={value === c.hex} onChange={() => onChange(c.hex)} />
            {value === c.hex && <Icon name="check" size={18} />}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* ---------- Fields ---------- */

type FieldProps = {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  error?: string
  hint?: string
  icon?: string
  end?: ReactNode
  rows?: number
  hideLabel?: boolean
} & Pick<InputHTMLAttributes<HTMLInputElement>, 'type' | 'autoComplete' | 'inputMode' | 'maxLength' | 'enterKeyHint'>

export function Field({ label, value, onChange, error, hint, icon, end, rows, hideLabel, ...input }: FieldProps) {
  const id = useId()
  const note = error || hint
  const shared = {
    id, value, placeholder: input.placeholder, maxLength: input.maxLength,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? `${id}-note` : undefined,
  }
  return (
    <div className="field">
      <label htmlFor={id} className={cx(hideLabel && 'sr')}>{label}</label>
      <div className={cx('box-input', !!rows && 'tall', error && 'bad')}>
        {icon && <Icon name={icon} />}
        {rows ? (
          <textarea {...shared} rows={rows} style={{ minHeight: rows * 26 }} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input {...input} {...shared} onChange={(e) => onChange(e.target.value)} />
        )}
        {end}
      </div>
      {note && (
        <p id={`${id}-note`} className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>{note}</p>
      )}
    </div>
  )
}

/** Looks like a field and opens a picker. */
export function PickField({ label, value, placeholder, icon, onClick, error }: {
  label: string
  value: string
  placeholder: string
  icon?: string
  onClick: () => void
  error?: string
}) {
  const id = useId()
  return (
    <div className="field">
      <span className="label" id={id}>{label}</span>
      <button type="button" className={cx('box-input', !value && 'blank', error && 'bad')} aria-labelledby={`${id} ${id}-v`} aria-haspopup="dialog" onClick={onClick}>
        <span id={`${id}-v`}>{value || placeholder}</span>
        {icon && <Icon name={icon} />}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

/** One line to type in, with an Add button that appears once there is text. */
export function AddLine({ label, placeholder, onAdd }: { label: string; placeholder: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    onAdd(text.trim())
    setText('')
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); add() }}>
      <Field
        label={label} placeholder={placeholder} value={text} onChange={setText} maxLength={120} enterKeyHint="done"
        end={text.trim() && <button type="submit" className="link inline">Add</button>}
      />
    </form>
  )
}

export function Steps({ name, step, of }: { name: string; step: number; of: number }) {
  return (
    <div className="steps">
      <div className="between">
        <strong>{name}</strong>
        <span>Step {step} of {of}</span>
      </div>
      <div className="steps-bar" aria-hidden="true">
        {Array.from({ length: of }, (_, i) => <i key={i} className={cx(i < step && 'on')} />)}
      </div>
    </div>
  )
}

/* ---------- Sheets and dialogs ---------- */

type Close = (after?: () => void) => void

export function Sheet({ title, eyebrow, onClose, children, look = 'sheet', hideClose }: {
  title: string
  eyebrow?: string
  onClose: () => void
  children: ReactNode | ((close: Close) => ReactNode)
  look?: 'sheet' | 'dialog'
  hideClose?: boolean
}) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const close: Close = (after) => {
    if (timer.current) return
    setClosing(true)
    timer.current = setTimeout(() => {
      onClose()
      after?.()
    }, 180)
  }
  useBackCloses(() => close())

  useEffect(() => {
    const screens = document.getElementById('screens')!
    const opener = document.activeElement as HTMLElement | null
    screens.inert = true
    box.current!.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true })
    return () => {
      screens.inert = document.querySelectorAll('.overlay').length > 1
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Escape') return close()
    if (e.key !== 'Tab') return
    const items = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, a[href]')]
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement?.tagName === 'H2')) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first?.focus()
    }
  }

  return createPortal(
    <div className={cx('overlay', `as-${look}`, closing && 'closing')} onKeyDown={onKeyDown}>
      <div className="dim" onClick={() => close()} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id} ref={box}>
        <div className="sheet-head">
          <div>
            {eyebrow && <p>{eyebrow}</p>}
            <h2 id={id} tabIndex={-1}>{title}</h2>
          </div>
          {!hideClose && (
            <button className="icon-btn" aria-label="Close" onClick={() => close()}><Icon name="x" size={16} /></button>
          )}
        </div>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </div>,
    document.getElementById('overlays')!,
  )
}

export function SheetRow({ icon, tone, title, text, onClick, chevron, selected }: {
  icon?: string
  tone?: Tone
  title: string
  text?: string
  onClick: () => void
  chevron?: boolean
  selected?: boolean
}) {
  return (
    <button className="sheet-row" onClick={onClick} aria-pressed={selected}>
      {icon && <Circle icon={icon} tone={tone ?? 'gray'} />}
      <span className="row-text">
        <strong>{title}</strong>
        {text && <span>{text}</span>}
      </span>
      {chevron && <Icon name="right" size={16} />}
      {selected && <Icon name="check-lg" size={18} />}
    </button>
  )
}

/** A short list to pick one thing from. */
export function ChoiceSheet<T extends string | number>({ title, value, options, onPick, onClose }: {
  title: string
  value: T | null
  options: { id: T; label: string; text?: string }[]
  onPick: (v: T) => void
  onClose: () => void
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      {(close) => (
        <div className="scroll-list">
          {options.map((o) => (
            <SheetRow key={o.id} title={o.label} text={o.text} selected={o.id === value} onClick={() => { onPick(o.id); close() }} />
          ))}
        </div>
      )}
    </Sheet>
  )
}

export function Confirm({ title, text, yes, no, onYes, onClose }: {
  title: string
  text: string
  yes: string
  no: string
  onYes: () => void
  onClose: () => void
}) {
  return (
    <Sheet title={title} look="dialog" hideClose onClose={onClose}>
      {(close) => (
        <>
          <span className="dialog-icon"><Circle icon="warn" tone="red" size={26} /></span>
          <p>{text}</p>
          <Button kind="danger" onClick={() => close(onYes)}>{yes}</Button>
          <Button kind="plain" onClick={() => close()}>{no}</Button>
        </>
      )}
    </Sheet>
  )
}

/* ---------- Result and waiting screens ---------- */

export function SuccessMark() {
  return (
    <div className="success" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
      <svg viewBox="0 0 64 64" width="64" height="64">
        <circle cx="32" cy="32" r="32" />
        <path d="M21 33l8 8 15-17" pathLength="1" />
      </svg>
    </div>
  )
}

export function Success({ bar = 'Done', title, text, children, footer, onBack }: {
  bar?: string
  title: string
  text: ReactNode
  children?: ReactNode
  footer: ReactNode
  onBack?: () => void
}) {
  return (
    <Screen title={bar} footer={footer} onBack={onBack}>
      <div className="result" role="status">
        <SuccessMark />
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {children}
    </Screen>
  )
}

export function Working({ bar, title, onDone }: { bar: string; title: string; onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const t = setTimeout(() => done.current(), 1100)
    return () => clearTimeout(t)
  }, [])
  return (
    <Screen title={bar} back={false}>
      <Card className="working">
        <span className="spinner" aria-hidden="true" />
        <h2 role="status">{title}</h2>
        <p>This takes a moment</p>
      </Card>
    </Screen>
  )
}

/* ---------- Drafts ---------- */

const draftKey = (k: string) => `planperfect.draft.${k}`
const drafts = new Map<string, object>()

/** Form values that survive leaving the screen or reloading the page. Never use it for passwords. */
export function useDraft<T extends object>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    const open = drafts.get(key) as T | undefined
    if (open) return open
    try {
      const raw = sessionStorage.getItem(draftKey(key))
      if (raw) return { ...initial(), ...JSON.parse(raw) }
    } catch {
      /* start blank */
    }
    return initial()
  })
  const set = (patch: Partial<T>) => {
    const next = { ...((drafts.get(key) as T | undefined) ?? value), ...patch }
    drafts.set(key, next)
    setValue(next)
    try {
      sessionStorage.setItem(draftKey(key), JSON.stringify(next))
    } catch {
      /* a large picture may not fit; the form keeps working from memory */
    }
  }
  return [value, set] as const
}

export function clearDraft(key: string) {
  drafts.delete(key)
  try {
    sessionStorage.removeItem(draftKey(key))
  } catch {
    /* nothing to clear */
  }
}

/* ---------- Shared cards ---------- */

export function ProjectCard({ project: p, onClick }: { project: Project; onClick: () => void }) {
  const { tasks } = useStore()
  const { percent } = projectProgress(p, tasks)
  return (
    <button className="card project-card" onClick={onClick}>
      <strong>{p.name}</strong>
      {p.description && <span className="soft">{p.description}</span>}
      <Bar value={percent} label={`${p.name} progress`} />
      <span className="meta">
        {p.completedAt ? <Badge tone="green">Completed</Badge> : <PriorityBadge priority={p.priority} />}
        <span className="soft">{p.completedAt ? shortDate(new Date(p.completedAt)) : `Due ${shortDate(p.end)}`}</span>
        <span className="c-blue end">{percent}%</span>
      </span>
    </button>
  )
}

export function TaskCard({ task: t, onOpen, onToggle }: { task: Task; onOpen: () => void; onToggle: (v: boolean) => void }) {
  return (
    <div className={cx('card', 'task-card', 'edge', `e-${t.doneAt ? 'green' : priorityTone[t.priority]}`)}>
      <button className="task-main" onClick={onOpen}>
        <strong><span className={cx('strike', !!t.doneAt && 'on')}>{t.title}</span></strong>
        {t.description && <span className="soft">{t.description}</span>}
        <span className="meta">
          {t.doneAt ? <Badge tone="green">Completed</Badge> : <PriorityBadge priority={t.priority} />}
          <span className="soft">
            {t.doneAt ? shortDate(new Date(t.doneAt)) : t.due ? `Due ${dueWord(t.due)}` : 'No due date'}
          </span>
        </span>
      </button>
      <Check on={!!t.doneAt} onChange={onToggle} label={`${t.title}, done`} />
    </div>
  )
}
