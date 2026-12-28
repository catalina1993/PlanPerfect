import { useEffect, useRef, useState } from 'react'
import { clockOf, dayWord, longDate, shortDate, today } from '../dates'
import { download, readFile, saveFile, deleteFile, sizeText } from '../files'
import { Icon } from '../icons'
import { cap, groupTasks, plural, projectProgress, spreadDates, uid } from '../logic'
import { useNav } from '../nav'
import { DateSheet } from '../pickers'
import { defaultProjectSettings } from '../sample'
import { getState, log, newTask, setTaskDone, update, useStore } from '../store'
import type { DateStr, Priority, Project, ProjectFile, ProjectSettings, Tone } from '../types'
import {
  Badge, Bar, Button, Card, Circle, ChoiceSheet, Confirm, Empty, Field, LinkButton, Options, PRIORITIES, PickField, PriorityBadge,
  ProjectCard, RowCard, Screen, Section, Sheet, SheetRow, Stats, Steps, Success, Swatches, Tabs, TaskCard, Toggle, Working,
  clearDraft, cx, useDraft,
} from '../ui'
import { Missing } from './home'

export const PROJECT_COLORS = [
  { name: 'Blue', hex: '#3d61c7' }, { name: 'Purple', hex: '#a855f7' }, { name: 'Green', hex: '#22c55e' },
  { name: 'Red', hex: '#ef4444' }, { name: 'Yellow', hex: '#eab308' }, { name: 'Pink', hex: '#ec4899' },
]

/* ---------- Lists ---------- */

export function Projects() {
  const { projects } = useStore()
  const nav = useNav()
  const [q, setQ] = useState('')
  const open = (p: Project) => nav.push({ name: 'project', id: p.id })
  const active = projects.filter((p) => !p.completedAt)
  const done = projects.filter((p) => p.completedAt)
  const shared = projects.filter((p) => !p.settings.private)
  const words = q.trim().toLowerCase()
  const found = projects.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(words))
  const all = (view: string) => nav.push({ name: 'all-projects', view })
  return (
    <Screen title="Projects" tab="home" action={<Button compact onClick={() => nav.push({ name: 'new-project', view: '1' })}>Create</Button>}>
      <Field label="Search projects" icon="search" type="search" value={q} onChange={setQ} placeholder="Project name" />
      {words ? (
        <Section title={`${plural(found.length, 'project')} found`}>
          {found.map((p) => <ProjectCard key={p.id} project={p} onClick={() => open(p)} />)}
          {!found.length && <Empty title="No match" text="Check the spelling or try a shorter word." />}
        </Section>
      ) : (
        <>
          <Stats items={[
            { value: active.length, label: 'Active', tone: 'blue', onClick: () => all('active') },
            { value: done.length, label: 'Completed', tone: 'green', onClick: () => all('done') },
            { value: shared.length, label: 'Shared', tone: 'purple', onClick: () => all('shared') },
          ]} />
          <Section title="Active" action={active.length > 0 && <LinkButton label="See all active projects" onClick={() => all('active')}>See all</LinkButton>}>
            {active.map((p) => <ProjectCard key={p.id} project={p} onClick={() => open(p)} />)}
            {!active.length && <Empty title="No active projects" text="Create a project to turn a goal into small steps." />}
          </Section>
          {done.length > 0 && (
            <Section title="Completed" action={<LinkButton label="See all completed projects" onClick={() => all('done')}>See all</LinkButton>}>
              {done.map((p) => (
                <button key={p.id} className="card edge e-green done-project" onClick={() => open(p)}>
                  <span className="row-text"><strong>{p.name}</strong><span>Finished {shortDate(new Date(p.completedAt!))}</span></span>
                  <Badge tone="green">Completed</Badge>
                </button>
              ))}
            </Section>
          )}
        </>
      )}
    </Screen>
  )
}

export function AllProjects() {
  const { projects } = useStore()
  const nav = useNav()
  const view = (nav.route.view ?? 'active') as 'active' | 'done' | 'shared'
  const list = projects.filter((p) => (view === 'shared' ? !p.settings.private : view === 'done' ? p.completedAt : !p.completedAt))
  return (
    <Screen title="All projects" tab="home" action={<Button compact onClick={() => nav.push({ name: 'new-project', view: '1' })}>Create</Button>}>
      <Tabs
        label="Show" value={view} onChange={(v) => nav.replace({ name: 'all-projects', view: v })}
        options={[{ id: 'active', label: 'Active' }, { id: 'done', label: 'Completed' }, { id: 'shared', label: 'Shared' }]}
      />
      {list.map((p) => <ProjectCard key={p.id} project={p} onClick={() => nav.push({ name: 'project', id: p.id })} />)}
      {!list.length && <Empty title="Nothing here yet" text={view === 'shared' ? 'Turn off Private in a project’s settings to list it here.' : 'Projects will show up here.'} />}
    </Screen>
  )
}

/* ---------- One project ---------- */

const activityLook: Record<string, [string, Tone]> = {
  done: ['check', 'green'], upload: ['upload', 'blue'], comment: ['chat', 'purple'], people: ['people', 'orange'], created: ['plus', 'blue'], note: ['journal', 'orange'],
}
const fileIcon = (f: ProjectFile) => (f.mime.startsWith('image/') ? 'file-image' : f.mime.includes('pdf') ? 'file-pdf' : 'file-text')

export function ProjectScreen() {
  const s = useStore()
  const nav = useNav()
  const [filter, setFilter] = useState<'all' | 'todo' | 'doing' | 'done'>('all')
  const [uploading, setUploading] = useState(false)
  const p = s.projects.find((x) => x.id === nav.route.id)
  if (!p) return <Missing />
  const view = (nav.route.view ?? 'tasks') as 'tasks' | 'files' | 'activity'
  const pr = projectProgress(p, s.tasks)
  const mine = s.tasks.filter((t) => t.projectId === p.id)
  const started = (t: (typeof mine)[number]) => t.tracked > 0 || t.subtasks.some((x) => x.done)
  const shown = mine.filter((t) =>
    filter === 'all' ? true : filter === 'done' ? t.doneAt : filter === 'doing' ? !t.doneAt && started(t) : !t.doneAt && !started(t))
  return (
    <Screen
      title={p.name} tab="home"
      action={<Button compact onClick={() => (view === 'files' ? setUploading(true) : nav.push({ name: 'new-task', id: p.id }))}>Add</Button>}
    >
      <Card className="progress">
        <div className="between"><h2>Progress</h2><span className="c-blue">{pr.percent}%</span></div>
        <Bar value={pr.percent} label="Project progress" />
        <div className="between soft">
          <span>{pr.done} of {plural(pr.total, 'task')} completed</span>
          <span>{p.completedAt ? `Finished ${shortDate(new Date(p.completedAt))}` : `${pr.left} remaining`}</span>
        </div>
      </Card>
      {view === 'tasks' && (
        <Stats items={[
          { value: pr.total, label: 'Total', tone: 'blue' }, { value: pr.done, label: 'Completed', tone: 'green' }, { value: pr.overdue, label: 'Overdue', tone: 'red' },
        ]} />
      )}
      <Tabs
        label="Project sections" value={view} onChange={(v) => nav.replace({ name: 'project', id: p.id, view: v })}
        options={[{ id: 'tasks', label: 'Tasks' }, { id: 'files', label: 'Files' }, { id: 'activity', label: 'Activity' }]}
      />
      {view === 'tasks' && (
        <>
          <div className="chips" role="group" aria-label="Show tasks">
            {([['all', 'All'], ['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']] as const).map(([id, label]) => (
              <button key={id} className={cx('chip', filter === id && 'on')} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
          {groupTasks(shown).map((g) => (
            <Section key={g.title} title={g.title}>
              {g.tasks.map((t) => (
                <TaskCard key={t.id} task={t} onOpen={() => nav.push({ name: 'task', id: t.id })} onToggle={(v) => setTaskDone(t.id, v)} />
              ))}
            </Section>
          ))}
          {!shown.length && <Empty title={mine.length ? 'No tasks here' : 'No tasks yet'} text={mine.length ? 'Choose another filter to see the rest.' : 'Tap Add to write down the first step.'} />}
        </>
      )}
      {view === 'files' && (
        <Section title="Files">
          {p.files.map((f) => (
            <RowCard key={f.id} icon={fileIcon(f)} tone="blue" title={f.name} text={`${sizeText(f.size)}, ${dayWord(f.addedAt)}`} onClick={() => nav.push({ name: 'file', id: p.id, view: f.id })} />
          ))}
          {!p.files.length && <Empty title="No files yet" text="Tap Add to keep a photo or a document with this project." />}
        </Section>
      )}
      {view === 'activity' && (
        <Section title="Activity">
          {p.activity.length ? (
            <Card className="rows">
              {p.activity.slice(0, 30).map((a) => (
                <div className="row" key={a.id}>
                  <Circle icon={activityLook[a.kind][0]} tone={activityLook[a.kind][1]} />
                  <span className="row-text"><strong>{a.text}</strong><span>{dayWord(a.at)}, {clockOf(a.at)}</span></span>
                </div>
              ))}
            </Card>
          ) : <Empty title="No activity yet" text="Finished tasks and new files will show up here." />}
        </Section>
      )}
      <RowCard icon="gear" tone="gray" title="Project settings" text={`${longDate(p.start)} to ${longDate(p.end)}`} onClick={() => nav.push({ name: 'project-settings', id: p.id })} />
      {uploading && <UploadSheet project={p} onClose={() => setUploading(false)} />}
    </Screen>
  )
}

function UploadSheet({ project, onClose }: { project: Project; onClose: () => void }) {
  const nav = useNav()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const pick = (accept: string, camera = false) => {
    const el = input.current!
    el.accept = accept
    if (camera) el.setAttribute('capture', 'environment')
    else el.removeAttribute('capture')
    el.click()
  }
  const add = async (file: File) => {
    const id = uid()
    try {
      await saveFile(id, file)
    } catch {
      return setError('This file could not be saved on this device. Try a smaller one.')
    }
    update((s) => {
      s.projects.find((p) => p.id === project.id)?.files.unshift({ id, name: file.name, size: file.size, mime: file.type, addedAt: Date.now() })
      log(s, project.id, 'upload', `${file.name} added`)
    })
    onClose()
    nav.push({ name: 'uploaded', view: file.name })
  }
  return (
    <Sheet title="Add a file" onClose={onClose}>
      <SheetRow icon="camera" tone="blue" title="Take a photo" text="Use your camera" onClick={() => pick('image/*', true)} />
      <SheetRow icon="images" tone="purple" title="Choose a photo" text="From your library" onClick={() => pick('image/*')} />
      <SheetRow icon="folder" tone="orange" title="Browse files" text="From this device" onClick={() => pick('')} />
      <input ref={input} type="file" hidden data-testid="file-input" onChange={(e) => { const f = e.target.files?.[0]; if (f) void add(f) }} />
      {error && <p className="error" role="alert">{error}</p>}
    </Sheet>
  )
}

export function Uploaded() {
  const nav = useNav()
  return <Success title="Upload complete" text={`${nav.route.view} was added`} footer={<Button onClick={nav.back}>Back to files</Button>} />
}

export function FileScreen() {
  const { projects } = useStore()
  const nav = useNav()
  const project = projects.find((p) => p.id === nav.route.id)
  const file = project?.files.find((f) => f.id === nav.route.view)
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const [asking, setAsking] = useState(false)
  const id = file?.id
  const isImage = file?.mime.startsWith('image/')

  useEffect(() => {
    if (!id || !isImage) return
    let made = ''
    readFile(id).then((b) => { if (b) setUrl((made = URL.createObjectURL(b))) }, () => setMessage('The preview could not be opened.'))
    return () => URL.revokeObjectURL(made)
  }, [id, isImage])

  if (!project || !file) return <Missing />
  const save = async () => {
    try {
      const data = file.text ? new Blob([file.text], { type: file.mime }) : await readFile(file.id)
      if (!data) throw new Error('missing')
      await download(file.name, data)
      setMessage(`${file.name} is ready. Look in your downloads.`)
    } catch {
      setMessage('The file was not saved. Your browser may not allow downloads here.')
    }
  }
  return (
    <Screen title="File">
      <div className="file-view">
        {url ? <img src={url} alt={file.name} /> : file.text ? <pre>{file.text}</pre> : <Icon name={fileIcon(file)} size={64} />}
        <strong>{file.name}</strong>
        <span className="soft">{sizeText(file.size)}, added {shortDate(new Date(file.addedAt))}</span>
      </div>
      {message && <p className="alert info" role="status">{message}</p>}
      <RowCard icon="download" tone="blue" title="Save to this device" text="Keep a copy in your downloads" onClick={() => void save()} />
      <RowCard icon="trash" tone="red" title="Delete file" text="Remove it from this project" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm
          title="Delete this file?" text={`“${file.name}” will be removed. You can’t undo this.`} yes="Delete file" no="Keep file" onClose={() => setAsking(false)}
          onYes={() => {
            nav.back()
            void deleteFile(file.id)
            update((s) => { const p = s.projects.find((x) => x.id === project.id); if (p) p.files = p.files.filter((f) => f.id !== file.id) })
          }}
        />
      )}
    </Screen>
  )
}

/* ---------- Create and change a project ---------- */

interface Details {
  name: string
  description: string
  start: DateStr | null
  end: DateStr | null
  goals: string
  type: 'work' | 'personal'
  priority: Priority
}
interface ProjectDraft extends Details {
  tasks: { id: string; title: string; priority: Priority }[]
  color: string
  settings: ProjectSettings
}

const blankProject = (): ProjectDraft => ({
  name: '', description: '', start: null, end: null, goals: '', type: 'work', priority: 'medium', tasks: [],
  color: PROJECT_COLORS[0].hex, settings: { ...defaultProjectSettings, private: getState().settings.privateProjects },
})

function detailErrors(d: Details) {
  return {
    name: d.name.trim() ? '' : 'Give the project a name.',
    start: d.start ? '' : 'Choose a start date.',
    end: !d.end ? 'Choose an end date.' : d.start && d.end < d.start ? 'The end date is before the start date.' : '',
  }
}

function DetailsForm({ d, set, tried }: { d: Details; set: (p: Partial<Details>) => void; tried: boolean }) {
  const [picking, setPicking] = useState<'start' | 'end' | null>(null)
  const e = tried ? detailErrors(d) : { name: '', start: '', end: '' }
  return (
    <Card className="form">
      <Field label="Project Name" value={d.name} onChange={(name) => set({ name })} placeholder="What is it called?" maxLength={60} error={e.name} />
      <Field label="Description" rows={3} value={d.description} onChange={(description) => set({ description })} placeholder="What is it about?" maxLength={300} />
      <PickField label="Start Date" icon="calendar3" value={d.start ? longDate(d.start) : ''} placeholder="Choose a date" onClick={() => setPicking('start')} error={e.start} />
      <PickField label="End Date" icon="calendar3" value={d.end ? longDate(d.end) : ''} placeholder="Choose a date" onClick={() => setPicking('end')} error={e.end} />
      <Field label="Goals" rows={3} value={d.goals} onChange={(goals) => set({ goals })} placeholder="What do you want to reach?" maxLength={300} />
      <Options
        look="radio" label="Project Type" value={d.type} onChange={(type) => set({ type })}
        options={[{ id: 'work', label: 'Work Project', text: 'Business related' }, { id: 'personal', label: 'Personal', text: 'Personal goals' }]}
      />
      <Options look="radio" label="Priority Level" value={d.priority} onChange={(priority) => set({ priority })} options={[...PRIORITIES]} />
      {picking && (
        <DateSheet
          label={picking === 'start' ? 'Start date' : 'End date'} value={d[picking]} min={picking === 'end' ? (d.start ?? undefined) : undefined}
          onClose={() => setPicking(null)} onPick={(v) => set({ [picking]: v })}
        />
      )}
    </Card>
  )
}

const BEFORE = [5, 10, 15, 30, 60].map((id) => ({ id, label: id === 60 ? '1 hour before' : `${id} minutes before` }))
const EVERY = [
  { id: 0, label: 'Do not repeat' }, { id: 5, label: 'Every 5 minutes' }, { id: 10, label: 'Every 10 minutes' }, { id: 30, label: 'Every 30 minutes' },
]
const labelOf = (list: { id: number; label: string }[], id: number) => list.find((x) => x.id === id)?.label ?? ''

function SettingsForm({ color, settings: s, set }: { color: string; settings: ProjectSettings; set: (p: { color?: string; settings?: ProjectSettings }) => void }) {
  const [picking, setPicking] = useState<'before' | 'every' | null>(null)
  const change = (p: Partial<ProjectSettings>) => set({ settings: { ...s, ...p } })
  const line = (icon: string, label: string, key: 'taskReminders' | 'deadlineAlerts' | 'private' | 'autoSchedule' | 'smartProgress', text?: string) => (
    <div className="setting">
      <Icon name={icon} size={16} />
      <span>{label}{text && <small>{text}</small>}</span>
      <Toggle label={label} on={s[key]} onChange={(v) => change({ [key]: v })} />
    </div>
  )
  const box = (icon: string, title: string, text: string, onClick: () => void) => (
    <button type="button" className="setting-box" onClick={onClick}>
      <Icon name={icon} size={16} />
      <span className="row-text"><strong>{title}</strong><small>{text}</small></span>
      <Icon name="right" size={16} />
    </button>
  )
  return (
    <Card className="settings">
      <Swatches label="Project Color" value={color} colors={PROJECT_COLORS} onChange={(c) => set({ color: c })} />
      <div><h3>Notifications</h3>{line('bell-fill', 'Task reminders', 'taskReminders')}{line('calendar-check-fill', 'Deadline alerts', 'deadlineAlerts')}</div>
      <div className="gap">
        <h3>Reminder Settings</h3>
        {box('clock-fill', 'Default reminder time', labelOf(BEFORE, s.remindBefore), () => setPicking('before'))}
        {box('repeat', 'Repeat reminders', labelOf(EVERY, s.repeatEvery), () => setPicking('every'))}
      </div>
      <div><h3>Privacy Settings</h3>{line('eye-fill', 'Private project', 'private')}</div>
      <div>
        <h3>Automation</h3>
        {line('magic', 'Auto-schedule tasks', 'autoSchedule', 'Spreads new tasks up to the end date')}
        {line('graph', 'Smart progress tracking', 'smartProgress', 'Counts finished sub-tasks too')}
      </div>
      {picking === 'before' && <ChoiceSheet title="Default reminder time" value={s.remindBefore} options={BEFORE} onPick={(remindBefore) => change({ remindBefore })} onClose={() => setPicking(null)} />}
      {picking === 'every' && <ChoiceSheet title="Repeat reminders" value={s.repeatEvery} options={EVERY} onPick={(repeatEvery) => change({ repeatEvery })} onClose={() => setPicking(null)} />}
    </Card>
  )
}

const STEP_NAMES = ['Details', 'Tasks', 'Settings', 'Review']

export function NewProject() {
  const nav = useNav()
  const step = Number(nav.route.view ?? 1)
  /** Opened from Review to change one part. */
  const editing = nav.route.id === 'edit'
  const [d, set] = useDraft('project', blankProject)
  const [tried, setTried] = useState(false)
  const [text, setText] = useState('')
  const [taskError, setTaskError] = useState('')
  const [priority, setPriority] = useState<Priority>('high')
  const [busy, setBusy] = useState(false)

  const next = () => {
    if (step === 1 && Object.values(detailErrors(d)).some(Boolean)) {
      setTried(true)
      requestAnimationFrame(() => document.querySelector('.screen .error')?.scrollIntoView({ block: 'center' }))
      return
    }
    if (step === 2 && text.trim()) addTask()
    // The details can be missing when the draft was already used or cleared.
    if (step === 4 && Object.values(detailErrors(d)).some(Boolean)) return nav.push({ name: 'new-project', view: '1', id: 'edit' })
    if (step === 4) setBusy(true)
    else if (editing) nav.back()
    else nav.push({ name: 'new-project', view: String(step + 1) })
  }
  const addTask = () => {
    if (!text.trim()) return setTaskError('Write the task first.')
    set({ tasks: [...d.tasks, { id: uid(), title: text.trim(), priority }] })
    setText('')
  }
  const create = () => {
    const id = uid()
    const from = d.start! > today() ? d.start! : today()
    const dates = d.settings.autoSchedule ? spreadDates(d.tasks.length, from, d.end! > from ? d.end! : from) : []
    update((s) => {
      s.projects.unshift({
        id, name: d.name.trim(), description: d.description.trim(), goals: d.goals.trim(), start: d.start!, end: d.end!,
        type: d.type, priority: d.priority, color: d.color, settings: d.settings, completedAt: null, createdAt: Date.now(), files: [], activity: [],
      })
      log(s, id, 'created', `${d.name.trim()} created`)
      d.tasks.forEach((t, i) => s.tasks.push(newTask({ title: t.title, priority: t.priority, projectId: id, due: dates[i] ?? null, remind: d.settings.taskReminders })))
    })
    clearDraft('project')
    nav.reset({ name: 'home' }, { name: 'project-created', id })
  }
  if (busy) return <Working bar="Create project" title="Creating your project" onDone={create} />

  const back = <Button kind="teal" onClick={nav.back}>Back</Button>
  const count = (p: Priority) => plural(d.tasks.filter((t) => t.priority === p).length, 'task')
  const edit = (view: string) => <LinkButton label={`Edit ${STEP_NAMES[Number(view) - 1].toLowerCase()}`} onClick={() => nav.push({ name: 'new-project', view, id: 'edit' })}>Edit</LinkButton>
  return (
    <Screen
      title="Create project"
      footer={
        editing ? <Button onClick={next}>Done</Button>
          : step === 1 ? <Button onClick={next}>Next</Button>
            : <div className="pair">{back}<Button onClick={next}>{step === 4 ? 'Create project' : 'Next'}</Button></div>
      }
    >
      <Steps name={STEP_NAMES[step - 1]} step={step} of={4} />
      {step === 1 && <DetailsForm d={d} set={set} tried={tried} />}
      {step === 2 && (
        <>
          <form className="card form" onSubmit={(e) => { e.preventDefault(); addTask() }}>
            <Field label="Task name" value={text} onChange={(v) => { setText(v); setTaskError('') }} error={taskError} placeholder="What needs to be done?" maxLength={80} enterKeyHint="done" />
            <Options look="tint" label="Task priority" hideLabel value={priority} onChange={setPriority} options={[...PRIORITIES]} />
            <Button type="submit" kind="teal" icon="plus" >Add task</Button>
          </form>
          <Section title={d.tasks.length ? `${plural(d.tasks.length, 'task')} added` : 'No tasks yet'}>
            {d.tasks.map((t) => (
              <div key={t.id} className={cx('card edge draft-task pop', `e-${t.priority === 'high' ? 'red' : t.priority === 'medium' ? 'orange' : 'blue'}`)}>
                <span className="row-text"><strong>{t.title}</strong><span><PriorityBadge priority={t.priority} /></span></span>
                <button className="icon-btn" aria-label={`Remove ${t.title}`} onClick={() => set({ tasks: d.tasks.filter((x) => x.id !== t.id) })}><Icon name="x" size={16} /></button>
              </div>
            ))}
            {!d.tasks.length && <Card><p className="soft">Tasks you add will show up here.</p></Card>}
          </Section>
        </>
      )}
      {step === 3 && <SettingsForm color={d.color} settings={d.settings} set={set} />}
      {step === 4 && (
        <>
          <Review title="Details" action={edit('1')} rows={[
            ['Name', d.name], ['Dates', d.start && d.end ? `${longDate(d.start)} to ${longDate(d.end)}` : ''], ['Type', cap(d.type)], ['Priority', cap(d.priority)],
          ]} />
          <Review title="Tasks" action={edit('2')} rows={[['High priority', count('high')], ['Medium priority', count('medium')], ['Low priority', count('low')]]} />
          <Review title="Settings" action={edit('3')} rows={[
            ['Color', PROJECT_COLORS.find((c) => c.hex === d.color)!.name], ['Task reminders', d.settings.taskReminders ? labelOf(BEFORE, d.settings.remindBefore) : 'Off'],
            ['Repeat', labelOf(EVERY, d.settings.repeatEvery)], ['Visibility', d.settings.private ? 'Private' : 'Shared'],
          ]} />
        </>
      )}
    </Screen>
  )
}

function Review({ title, action, rows }: { title: string; action: React.ReactNode; rows: [string, string][] }) {
  return (
    <Card className="review">
      <div className="between"><h2 className="h-small">{title}</h2>{action}</div>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </Card>
  )
}

export function ProjectCreated() {
  const s = useStore()
  const nav = useNav()
  const p = s.projects.find((x) => x.id === nav.route.id)
  if (!p) return <Missing />
  return (
    <Success
      bar="Created" title="Project Created Successfully!" text="Your project has been set up and is ready to go"
      footer={
        <>
          <Button onClick={() => nav.replace({ name: 'project', id: p.id }, 'push')}>Go to dashboard</Button>
          <Button kind="plain" onClick={() => nav.replace({ name: 'new-project', view: '1' }, 'push')}>Create another project</Button>
        </>
      }
    >
      <Card className="stack">
        <div className="between"><h2 className="h-mid">{p.name}</h2><i className="color-dot" style={{ background: p.color }} /></div>
        {p.description && <p className="soft">{p.description}</p>}
        <div className="facts">
          <div><span>Start Date</span><strong>{longDate(p.start)}</strong></div>
          <div><span>End Date</span><strong>{longDate(p.end)}</strong></div>
        </div>
        <PriorityBadge priority={p.priority} />
      </Card>
    </Success>
  )
}

export function ProjectSettingsScreen() {
  const nav = useNav()
  const p = useStore().projects.find((x) => x.id === nav.route.id)
  const key = `project-${nav.route.id}`
  const [d, set] = useDraft(key, () => structuredClone(p) as Project)
  const [tried, setTried] = useState(false)
  const [asking, setAsking] = useState(false)
  if (!p) return <Missing />
  const leave = () => { clearDraft(key); nav.back() }
  const save = () => {
    if (Object.values(detailErrors(d)).some(Boolean)) return setTried(true)
    update((s) => {
      const x = s.projects.find((y) => y.id === p.id)!
      Object.assign(x, { name: d.name.trim(), description: d.description.trim(), goals: d.goals.trim(), start: d.start, end: d.end, type: d.type, priority: d.priority, color: d.color, settings: d.settings })
    })
    leave()
  }
  const { total } = projectProgress(p, getState().tasks)
  return (
    <Screen title="Project settings" onBack={leave} footer={<Button onClick={save}>Save changes</Button>}>
      <DetailsForm d={d} set={set as (x: Partial<Details>) => void} tried={tried} />
      <SettingsForm color={d.color} settings={d.settings} set={set} />
      <RowCard icon="trash" tone="red" title="Delete project" text="Removes its tasks and files too" onClick={() => setAsking(true)} />
      {asking && (
        <Confirm
          title="Delete this project?" text={`“${p.name}” and its ${plural(total, 'task')} will be removed. You can’t undo this.`} yes="Delete project" no="Keep project" onClose={() => setAsking(false)}
          onYes={() => {
            clearDraft(key)
            p.files.forEach((f) => !f.text && void deleteFile(f.id))
            nav.reset({ name: 'home' }, { name: 'projects' })
            update((s) => { s.projects = s.projects.filter((x) => x.id !== p.id); s.tasks = s.tasks.filter((t) => t.projectId !== p.id) })
          }}
        />
      )}
    </Screen>
  )
}
