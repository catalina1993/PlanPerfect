import { useState } from 'react'
import { clockOf, dayWord, hms, longDate, minutesText, toDateStr, today, weekStart } from '../dates'
import { Icon } from '../icons'
import { pct, plural, streak, uid } from '../logic'
import { useNav } from '../nav'
import { DateSheet } from '../pickers'
import { addTask, getState, newTask, pauseTimer, setTaskDone, startTimer, stopTimer, toggleRoutine, update, useStore } from '../store'
import type { DateStr, Priority, Routine, Task } from '../types'
import {
  AddLine, Badge, Bar, Button, Card, CheckRow, ChoiceSheet, Confirm, Empty, Field, LinkButton, Options, PRIORITIES, PickField,
  PriorityBadge, Row, RowCard, Screen, Success, Toggle, clearDraft, cx, timerName, timerSeconds, useDraft, useTick,
} from '../ui'
import { Missing } from './home'

interface TaskDraft {
  title: string
  description: string
  priority: Priority
  projectId: string | null
  due: DateStr | null
  remind: boolean
}

function TaskForm({ d, set, error }: { d: TaskDraft; set: (p: Partial<TaskDraft>) => void; error: string }) {
  const { projects } = useStore()
  const [picking, setPicking] = useState<'due' | 'project' | null>(null)
  return (
    <>
      <Card className="form">
        <Field label="Task name" value={d.title} onChange={(title) => set({ title })} placeholder="What needs to be done?" maxLength={80} error={error} />
        <Field label="Description" rows={3} value={d.description} onChange={(description) => set({ description })} placeholder="What is it about?" maxLength={300} />
        <Options look="tint" label="Priority" value={d.priority} onChange={(priority) => set({ priority })} options={[...PRIORITIES]} />
        <PickField label="Project" icon="folder" value={projects.find((p) => p.id === d.projectId)?.name ?? ''} placeholder="Choose a project" onClick={() => setPicking('project')} />
        <PickField label="Due date" icon="calendar3" value={d.due ? longDate(d.due) : ''} placeholder="Choose a date" onClick={() => setPicking('due')} />
      </Card>
      <Card className="rows">
        <Row icon="bell" tone="purple" title="Remind me" text="The day before and on the day" end={<Toggle label="Remind me" on={d.remind} onChange={(remind) => set({ remind })} />} />
      </Card>
      {picking === 'due' && <DateSheet label="Due date" value={d.due} onPick={(due) => set({ due })} onClose={() => setPicking(null)} />}
      {picking === 'project' && (
        <ChoiceSheet
          title="Choose a project" value={d.projectId ?? ''} onClose={() => setPicking(null)} onPick={(id) => set({ projectId: id || null })}
          options={[{ id: '', label: 'No project', text: 'Keep it on its own' }, ...projects.map((p) => ({ id: p.id, label: p.name, text: p.description }))]}
        />
      )}
    </>
  )
}

export function NewTask() {
  const nav = useNav()
  const [d, set] = useDraft<TaskDraft>('task', () => ({ title: '', description: '', priority: 'medium', projectId: nav.route.id ?? null, due: null, remind: true }))
  const [error, setError] = useState('')
  const save = () => {
    if (!d.title.trim()) return setError('Give the task a name.')
    const t = newTask({ ...d, title: d.title.trim(), description: d.description.trim() })
    addTask(t)
    clearDraft('task')
    nav.replace({ name: 'task-added', id: t.id }, 'push')
  }
  return (
    <Screen title="New task" footer={<Button onClick={save}>Add task</Button>}>
      <TaskForm d={d} set={(p) => { set(p); setError('') }} error={error} />
    </Screen>
  )
}

export function TaskAdded() {
  const nav = useNav()
  const t = useStore().tasks.find((x) => x.id === nav.route.id)
  if (!t) return <Missing />
  return (
    <Success
      bar="Saved" title="Task added" text={t.due ? <>{t.title} is due on<br />{longDate(t.due)}</> : `${t.title} is on your list`}
      footer={
        <>
          <Button onClick={() => nav.replace({ name: 'task', id: t.id }, 'push')}>View task</Button>
          <Button kind="plain" onClick={() => nav.replace({ name: 'new-task', id: t.projectId ?? undefined }, 'push')}>Add another task</Button>
        </>
      }
    />
  )
}

export function TaskScreen() {
  const s = useStore()
  const nav = useNav()
  const t = s.tasks.find((x) => x.id === nav.route.id)
  if (!t) return <Missing />
  const p = s.projects.find((x) => x.id === t.projectId)
  const done = t.subtasks.filter((x) => x.done).length
  const change = (fn: (x: Task) => void) => update((d) => fn(d.tasks.find((x) => x.id === t.id)!))
  const running = s.timer?.kind === 'task' && s.timer.refId === t.id
  return (
    <Screen
      title="Task details"
      footer={
        t.doneAt ? <Button kind="teal" onClick={() => setTaskDone(t.id, false)}>Mark as not done</Button> : (
          <div className="pair">
            <Button kind="teal" onClick={() => { if (!running) startTimer('task', t.id, null); nav.push({ name: 'timer' }) }}>{running ? 'Open timer' : 'Start timer'}</Button>
            <Button onClick={() => { setTaskDone(t.id, true); nav.push({ name: 'task-done', id: t.id }) }}>Complete</Button>
          </div>
        )
      }
    >
      <Card className={cx('stack edge', `e-${t.doneAt ? 'green' : t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'orange' : 'blue'}`)}>
        <h2>{t.title}</h2>
        {t.description && <p className="soft big">{t.description}</p>}
        <span className="meta">
          {t.doneAt ? <Badge tone="green">Completed</Badge> : <PriorityBadge priority={t.priority} />}
          <span className="soft">{t.doneAt ? `${dayWord(t.doneAt)}, ${clockOf(t.doneAt)}` : t.due ? `Due ${longDate(t.due)}` : 'No due date'}</span>
        </span>
      </Card>
      {(!t.doneAt || t.subtasks.length > 0) && (
        <Card className="stack">
          <div className="between"><h2 className="h-small">Sub-tasks</h2><span className="c-blue">{t.subtasks.length ? `${done} of ${t.subtasks.length}` : 'Optional'}</span></div>
          {t.subtasks.length > 0 && <Bar value={pct(done, t.subtasks.length)} label="Sub-tasks done" />}
          <div>
            {t.subtasks.map((x) => (
              <CheckRow key={x.id} on={x.done} onChange={(v) => change((d) => { d.subtasks.find((y) => y.id === x.id)!.done = v })}>{x.text}</CheckRow>
            ))}
          </div>
          {!t.doneAt && <AddLine label="Add a sub-task" placeholder="What else needs to happen?" onAdd={(text) => change((d) => { d.subtasks.push({ id: uid(), text, done: false }) })} />}
        </Card>
      )}
      <Card className="rows">
        <div className="between"><h2 className="h-small">Details</h2><LinkButton label="Edit task" onClick={() => nav.push({ name: 'edit-task', id: t.id })}>Edit</LinkButton></div>
        <Row
          icon="folder-fill" tone="blue" title="Project" text={p?.name ?? 'No project'}
          onClick={p && (() => nav.push({ name: 'project', id: p.id }))} end={p && <span className="row-end"><Icon name="right" size={16} /></span>}
        />
        <Row icon="bell-fill" tone="purple" title="Remind me" text="The day before and on the day" end={<Toggle label="Remind me" on={t.remind} onChange={(v) => change((d) => { d.remind = v })} />} />
        <Row icon="clock" tone="orange" title="Time tracked" text={t.tracked ? (t.tracked < 60 ? plural(t.tracked, 'second') : minutesText(t.tracked / 60)) : 'Nothing yet'} />
      </Card>
    </Screen>
  )
}

export function EditTask() {
  const nav = useNav()
  const t = useStore().tasks.find((x) => x.id === nav.route.id)
  const key = `task-${nav.route.id}`
  const [d, set] = useDraft<TaskDraft>(key, () => ({
    title: t?.title ?? '', description: t?.description ?? '', priority: t?.priority ?? 'medium', projectId: t?.projectId ?? null, due: t?.due ?? null, remind: t?.remind ?? true,
  }))
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  if (!t) return <Missing />
  const leave = () => { clearDraft(key); nav.back() }
  return (
    <Screen
      title="Edit task" onBack={leave}
      footer={
        <Button onClick={() => {
          if (!d.title.trim()) return setError('Give the task a name.')
          update((s) => { Object.assign(s.tasks.find((x) => x.id === t.id)!, d, { title: d.title.trim() }) })
          leave()
        }}>Save changes</Button>
      }
    >
      <TaskForm d={d} set={(p) => { set(p); setError('') }} error={error} />
      <RowCard icon="trash" tone="red" title="Delete task" text="Remove it from your planner" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm
          title="Delete this task?" text={`“${t.title}” will be removed. You can’t undo this.`} yes="Delete task" no="Keep task" onClose={() => setAsking(false)}
          onYes={() => {
            clearDraft(key)
            nav.reset({ name: 'home' }, t.projectId ? { name: 'project', id: t.projectId } : undefined)
            update((s) => { s.tasks = s.tasks.filter((x) => x.id !== t.id); if (s.timer?.refId === t.id) s.timer = null })
          }}
        />
      )}
    </Screen>
  )
}

export function TaskDone() {
  const nav = useNav()
  const t = useStore().tasks.find((x) => x.id === nav.route.id)
  if (!t) return <Missing />
  return (
    <Success
      title="Task completed" text={`Nice work. ${t.title} is done.`}
      footer={
        <>
          <Button onClick={() => (t.projectId ? nav.reset({ name: 'home' }, { name: 'project', id: t.projectId }) : nav.reset({ name: 'home' }))}>{t.projectId ? 'Back to project' : 'Go to Home'}</Button>
          <Button kind="plain" onClick={() => { setTaskDone(t.id, false); nav.back() }}>Undo</Button>
        </>
      }
    />
  )
}

/* ---------- Timer for tasks, routines and focus time ---------- */

/** Which routine step the timer has reached. */
function stepAt(r: Routine, spent: number) {
  let end = 0
  for (const [i, x] of r.steps.entries()) {
    end += x.minutes * 60
    if (spent < end) return i
  }
  return r.steps.length - 1
}

export function TimerScreen() {
  const s = useStore()
  const nav = useNav()
  const t = s.timer
  useTick(!!t?.startedAt)
  if (!t)
    return (
      <Screen title="Timer" footer={<Button onClick={() => nav.reset({ name: 'plan', view: 'timer' })}>Go to timers</Button>}>
        <Empty title="No timer is running" text="Start one from a task, a routine or the Plan tab." />
      </Screen>
    )
  const name = timerName(s, t)
  const paused = !t.startedAt
  const routine = t.kind === 'routine' ? s.routines.find((r) => r.id === t.refId) : undefined
  const task = t.kind === 'task' ? s.tasks.find((x) => x.id === t.refId) : undefined
  const seconds = timerSeconds(t)
  const spent = t.total === null ? seconds : t.total - seconds
  const now = routine?.steps.length ? stepAt(routine, spent) : -1
  const minutesSince = (from: string) =>
    s.focus.filter((f) => toDateStr(new Date(f.at)) >= from).reduce((n, f) => n + f.seconds, 0) / 60 + spent / 60
  const finish = () => {
    const { refId, kind } = t
    const saved = stopTimer()
    if (kind === 'routine') toggleRoutine(refId, true)
    nav.replace({ name: 'timer-done', id: refId, view: `${kind}:${saved}` }, 'push')
  }
  return (
    <Screen
      title={routine ? routine.name : t.kind === 'task' ? 'Time tracker' : 'Focus timer'}
      footer={
        <div className="pair">
          <Button kind="teal" onClick={() => pauseTimer(!paused)}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button onClick={finish}>{t.kind === 'task' ? 'Stop and save' : 'Finish'}</Button>
        </div>
      }
    >
      <Card className="timer">
        <Badge tone={paused ? 'gray' : now >= 0 ? 'purple' : 'green'}>{paused ? 'Paused' : now >= 0 ? routine!.steps[now].text : t.kind === 'task' ? 'Tracking' : 'Running'}</Badge>
        <div className="clock" role="timer" aria-label={t.total === null ? 'Time tracked' : 'Time remaining'}>{hms(seconds)}</div>
        <strong>{name}</strong>
        <span className="soft">{task ? (s.projects.find((p) => p.id === task.projectId)?.name ?? 'No project') : t.total !== null && `remaining of ${minutesText(t.total / 60)}`}</span>
        {t.total !== null && <Bar value={Math.round((spent / t.total) * 100)} label="Time passed" />}
      </Card>
      {routine && now >= 0 ? (
        <Card className="rows">
          <h2 className="h-small">Steps</h2>
          {routine.steps.map((x, i) => (
            <Row
              key={x.id} icon={i < now ? 'check' : i === now ? 'stopwatch' : 'clock'} tone={i < now ? 'green' : i === now ? 'purple' : 'gray'} title={x.text} text={`${x.minutes} min`}
              end={<Badge tone={i < now ? 'green' : i === now ? 'purple' : 'gray'}>{i < now ? 'Done' : i === now ? 'Now' : 'Next'}</Badge>}
            />
          ))}
        </Card>
      ) : (
        <div className="stats two">
          <div className="card stat"><b className="c-blue mid">{minutesText(Math.floor(minutesSince(today())))}</b><span>Today</span></div>
          <div className="card stat"><b className="c-green mid">{minutesText(Math.floor(minutesSince(weekStart(today()))))}</b><span>This week</span></div>
        </div>
      )}
    </Screen>
  )
}

export function TimerDone() {
  const nav = useNav()
  const [kind, secs] = (nav.route.view ?? 'focus:0').split(':')
  const seconds = Number(secs)
  const time = seconds < 60 ? plural(seconds, 'second') : minutesText(seconds / 60)
  const s = getState()
  const task = s.tasks.find((t) => t.id === nav.route.id)
  const routine = s.routines.find((r) => r.id === nav.route.id)
  if (kind === 'task')
    return <Success title="Time saved" text={`${time} added to ${task?.title ?? 'your task'}`} footer={<Button onClick={nav.back}>Back to task</Button>} />
  const toPlan = () => nav.reset({ name: 'plan', view: kind === 'focus' ? 'timer' : 'routine' })
  return (
    <Success
      title={routine ? `${routine.name} is done` : 'Well done'}
      text={routine ? `${time} today. ${routineLine(routine)}` : `${time} of focus time saved`}
      onBack={toPlan} footer={<Button onClick={toPlan}>{kind === 'focus' ? 'Back to timer' : 'Back to plan'}</Button>}
    />
  )
}

const routineLine = (r: Routine) => {
  const n = streak(r)
  return n > 1 ? `${n} in a row. Keep it going!` : 'A good start!'
}
