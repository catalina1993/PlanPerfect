import { useState } from 'react'
import avatar from '../assets/avatar.png'
import { ago, atTime, clock, dayDate, daysBetween, minutesText, toDateStr, today, weekStart, weekdayName } from '../dates'
import { Icon } from '../icons'
import { calendarItems, focusByDay, pct, plural, projectProgress, todaysTasks, upcomingAlerts } from '../logic'
import { useNav } from '../nav'
import { MonthGrid, MonthSwitch } from '../pickers'
import { update, useStore } from '../store'
import type { Tone } from '../types'
import { Badge, Bar, Button, Card, Circle, CreateMenu, Empty, LinkButton, Row, RowCard, Screen, Section, Stats, Toggle, cx } from '../ui'

export function Avatar({ size = 48 }: { size?: number }) {
  const { user } = useStore()
  if (user.sample) return <img className="avatar" src={avatar} alt="" width={size} height={size} />
  const initials = user.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  return <span className="avatar" style={{ width: size, height: size, fontSize: size / 2.6 }}>{initials}</span>
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const labelTone: Record<string, Tone> = { High: 'red', Medium: 'blue', Personal: 'green' }
const activityLook: Record<string, [string, Tone]> = {
  done: ['check', 'green'], upload: ['upload', 'blue'], comment: ['chat', 'purple'],
  people: ['people', 'orange'], created: ['plus', 'blue'], note: ['journal', 'orange'],
}

export function Home() {
  const s = useStore()
  const nav = useNav()
  const active = s.projects.filter((p) => !p.completedAt)
  const week = +atTime(weekStart(today()), '00:00')
  const doneThisWeek = s.tasks.filter((t) => t.doneAt && t.doneAt >= week).length
  const mine = todaysTasks(s.tasks)
  const done = mine.filter((t) => t.doneAt).length
  const percent = pct(done, mine.length)
  const nowMs = Date.now()
  const next = s.meetings
    .filter((m) => +atTime(m.date, m.end) > nowMs)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .slice(0, 3)
  const recent = [
    ...s.projects.flatMap((p) => p.activity.map((a) => ({ id: a.id, at: a.at, look: activityLook[a.kind], text: a.text, go: { name: 'project', id: p.id } }))),
    ...s.notes.map((n) => ({ id: n.id, at: n.createdAt, look: ['journal', 'orange'] as [string, Tone], text: `Added “${n.title}”`, go: { name: 'note', id: n.id } })),
  ].sort((a, b) => b.at - a.at).slice(0, 3)

  const actions: { title: string; text: string; icon: string; tone: Tone; go: string; view?: string }[] = [
    { title: 'Add Project', text: 'Create new project', icon: 'plus', tone: 'blue', go: 'new-project', view: '1' },
    { title: 'Set Reminder', text: 'Add new reminder', icon: 'bell-fill', tone: 'purple', go: 'new-reminder' },
    { title: 'View calendar', text: 'See all events', icon: 'calendar-week-fill', tone: 'green', go: 'calendar' },
    { title: 'Analytics', text: 'View insights', icon: 'graph', tone: 'orange', go: 'analytics' },
  ]
  return (
    <Screen
      tab="home"
      header={
        <header className="home-head">
          <div className="between">
            <div>
              <h1 tabIndex={-1}>{greeting()},</h1>
              <p>{s.user.name.split(' ')[0]}!</p>
            </div>
            <span className="head-actions">
              <button className="round" aria-label="Notifications" onClick={() => nav.push({ name: 'notifications' })}><Icon name="bell" size={20} /></button>
              <button className="round" aria-label="Profile" onClick={() => nav.push({ name: 'profile' })}><Avatar /></button>
            </span>
          </div>
          <div className="date"><span>Today</span><strong>{dayDate(new Date())}</strong></div>
        </header>
      }
    >
      <div className="tiles">
        <button className="tile blue" onClick={() => nav.push({ name: 'projects' })}>
          <span><Icon name="calendar-check-fill" /><em>Today</em></span><b>{active.length}</b>Projects
        </button>
        <button className="tile purple" onClick={() => nav.reset({ name: 'plan', view: 'reminder' })}>
          <span><Icon name="bell-fill" /><em>Active</em></span><b>{s.reminders.filter((r) => r.on).length}</b>Reminders
        </button>
        <button className="tile green" onClick={() => nav.push({ name: 'analytics' })}>
          <span><Icon name="trophy" /><em>Week</em></span><b>{doneThisWeek}</b>Completed
        </button>
      </div>
      <Card className="progress">
        <div className="between"><h2>Today’s Progress</h2><span className="c-blue">{percent}%</span></div>
        <Bar value={percent} label="Today’s progress" />
        <div className="between soft">
          <span>{mine.length ? `${done} of ${plural(mine.length, 'task')} completed` : 'No tasks due today'}</span>
          <span>{mine.length ? `${mine.length - done} remaining` : ''}</span>
        </div>
      </Card>
      <Section title="Quick Actions">
        <div className="quick">
          {actions.map((a) => (
            <button key={a.title} className="card" onClick={() => nav.push({ name: a.go, view: a.view })}>
              <Circle icon={a.icon} tone={a.tone} size={18} />
              <strong>{a.title}</strong>
              <span>{a.text}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Next Up" action={<LinkButton label="See all events" onClick={() => nav.push({ name: 'calendar' })}>See All</LinkButton>}>
        {next.length ? next.map((m) => (
          <button key={m.id} className="card meeting" onClick={() => nav.push({ name: 'meeting', id: m.id })}>
            <i className={`dot-${labelTone[m.label]}`} />
            <span className="row-text">
              <strong>{m.title}</strong>
              <span>{m.date !== today() && 'Tomorrow, '}{clock(m.start)} - {clock(m.end)}</span>
            </span>
            <Badge tone={labelTone[m.label]}>{m.label}</Badge>
          </button>
        )) : <Empty title="Nothing coming up" text="Meetings and events will show up here." />}
      </Section>
      <Section title="Recent Activity">
        {recent.length ? (
          <Card className="rows">
            {recent.map((r) => <Row key={r.id} icon={r.look[0]} tone={r.look[1]} title={r.text} text={ago(r.at)} onClick={() => nav.push(r.go)} />)}
          </Card>
        ) : <Empty title="No activity yet" text="Create a project, a task or a note to get started." />}
      </Section>
    </Screen>
  )
}

export function Notifications() {
  const s = useStore()
  const nav = useNav()
  const alerts = upcomingAlerts(s, today())
  const earlier = s.projects
    .flatMap((p) => p.activity.map((a) => ({ ...a, project: p })))
    .filter((a) => { const n = daysBetween(toDateStr(new Date(a.at)), today()); return n > 0 && n < 8 })
    .sort((a, b) => b.at - a.at)
    .slice(0, 5)
  return (
    <Screen title="Notifications" tab="home">
      <Section title="Today">
        {alerts.length
          ? alerts.map((a) => <RowCard key={a.key} icon={a.icon} tone={a.tone} title={a.title} text={a.detail} onClick={() => nav.push(a.go)} />)
          : <Empty title="All clear" text="Reminders and due dates for today will show up here." />}
      </Section>
      {!!earlier.length && (
        <Section title="Earlier">
          {earlier.map((a) => (
            <RowCard key={a.id} icon={activityLook[a.kind][0]} tone={activityLook[a.kind][1]} title={a.text} text={a.project.name} onClick={() => nav.push({ name: 'project', id: a.project.id })} />
          ))}
        </Section>
      )}
    </Screen>
  )
}

export function Calendar() {
  const s = useStore()
  const nav = useNav()
  const [day, setDay] = useState(nav.route.view ?? today())
  const [month, setMonth] = useState(day)
  const [adding, setAdding] = useState(false)
  const items = calendarItems(s, day)
  return (
    <Screen title="Calendar" tab="home" action={<Button compact onClick={() => setAdding(true)}>Add</Button>}>
      <Card className="calendar">
        <MonthSwitch month={month} onChange={setMonth} />
        <MonthGrid short month={month} value={day} onPick={setDay} marked={(d) => calendarItems(s, d).some((i) => !i.quiet)} />
      </Card>
      <Section title={dayDate(day)}>
        {items.length
          ? items.map((i) => (
              <RowCard key={i.key} icon={i.icon} tone={i.tone} title={i.title} text={i.detail} onClick={() => { nav.replace({ name: 'calendar', view: day }); nav.push(i.go) }} />
            ))
          : <Empty title="Nothing planned" text="Enjoy the free day, or add something new." />}
      </Section>
      {adding && <CreateMenu onClose={() => setAdding(false)} />}
    </Screen>
  )
}

export function Meeting() {
  const s = useStore()
  const nav = useNav()
  const m = s.meetings.find((x) => x.id === nav.route.id)
  if (!m) return <Missing />
  return (
    <Screen
      title="Meeting"
      footer={<Button onClick={() => nav.push({ name: 'new-note', view: `Notes: ${m.title}` })}>Write meeting notes</Button>}
    >
      <Card className="stack">
        <Badge tone={labelTone[m.label]}>{m.label}</Badge>
        <h2>{m.title}</h2>
        <p className="soft big">{m.description}</p>
      </Card>
      <Card className="rows">
        <Row icon="clock" tone="orange" title="Time" text={`${m.date === today() ? '' : `${dayDate(m.date)}, `}${clock(m.start)} to ${clock(m.end)}`} />
        <Row icon="people" tone="blue" title="People" text={m.people} />
        <Row
          icon="bell" tone="purple" title="Reminder" text="15 minutes before"
          end={<Toggle on={m.remind} label="Reminder" onChange={(v) => update((d) => { d.meetings.find((x) => x.id === m.id)!.remind = v })} />}
        />
      </Card>
    </Screen>
  )
}

export function Analytics() {
  const s = useStore()
  const nav = useNav()
  const week = weekStart(today())
  const doneTasks = s.tasks.filter((t) => t.doneAt)
  const thisWeek = doneTasks.filter((t) => t.doneAt! >= +atTime(week, '00:00')).length
  const dated = doneTasks.filter((t) => t.due)
  const onTime = pct(dated.filter((t) => toDateStr(new Date(t.doneAt!)) <= t.due!).length, dated.length)
  const days = focusByDay(s.focus)
  const total = days.reduce((n, d) => n + d.minutes, 0)
  const top = Math.max(...days.map((d) => d.minutes))
  const best = days.find((d) => d.minutes === top)!
  const active = s.projects.filter((p) => !p.completedAt)
  return (
    <Screen title="Analytics" tab="home">
      <Stats items={[
        { value: thisWeek, label: 'Tasks done', tone: 'blue' },
        { value: total < 60 ? `${Math.round(total)} min` : `${(total / 60).toFixed(1).replace('.0', '')} h`, label: 'Focus time', tone: 'green' },
        { value: dated.length ? `${onTime}%` : '–', label: 'On time', tone: 'purple' },
      ]} />
      <Card className="stack">
        <h2 className="h-small">Focus time this week</h2>
        <ul className="chart">
          {days.map((d) => (
            <li key={d.day} className={cx(d.day === best.day && top > 0 && 'best')}>
              <span>{d.minutes < 1 ? 0 : d.minutes < 60 ? `${Math.round(d.minutes)} m` : `${(d.minutes / 60).toFixed(1).replace('.0', '')} h`}</span>
              <i style={{ height: top ? Math.max(3, (d.minutes / top) * 96) : 3 }} />
              <abbr title={weekdayName(d.day)}>{weekdayName(d.day).slice(0, 2)}</abbr>
            </li>
          ))}
        </ul>
        <p className="soft">
          {top > 0 ? `You have focused for about ${minutesText(total)} so far. ${weekdayName(best.day)} is your best day.` : 'Start a focus timer in Plan to see your week here.'}
        </p>
      </Card>
      <Card className="stack">
        <h2 className="h-small">Project progress</h2>
        {active.length ? active.map((p) => {
          const { percent } = projectProgress(p, s.tasks)
          return (
            <button key={p.id} className="project-line" onClick={() => nav.push({ name: 'project', id: p.id })}>
              <span className="between"><strong>{p.name}</strong><span className="c-blue">{percent}%</span></span>
              <Bar value={percent} label={`${p.name} progress`} />
            </button>
          )
        }) : <p className="soft">Projects you are working on will show up here.</p>}
      </Card>
    </Screen>
  )
}

/** Shown when something was deleted while its screen was still in the history. */
export function Missing() {
  const nav = useNav()
  return (
    <Screen title="Not here anymore" footer={<Button onClick={() => nav.reset({ name: 'home' })}>Go to Home</Button>}>
      <Empty title="This was removed" text="It may have been deleted on this device." />
    </Screen>
  )
}
