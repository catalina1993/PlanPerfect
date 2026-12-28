import { useState } from 'react'
import { useNav, type To } from '../nav'
import { isUnsaved, replaceContent, signOut, update, useStore } from '../store'
import type { Settings, Tone } from '../types'
import { Badge, Button, Card, Circle, Confirm, Field, Row, RowCard, Screen, Section, Success, Toggle, clearDraft, useDraft } from '../ui'
import { Avatar, Missing } from './home'

/* ---------- Resources ---------- */

interface Guide { title: string; minutes: number; icon: string; tone: Tone; text: string[]; cta: string; to: To }

const GUIDES: Record<string, Guide> = {
  week: {
    title: 'Plan your week in 10 minutes', minutes: 1, icon: 'calendar-check', tone: 'green', cta: 'See your calendar', to: { name: 'calendar' },
    text: ['Pick one time each week. Sunday evening works for many people.', 'List what must happen, then what would be nice. Keep the first list short.', 'Put each task on a day, and leave one evening empty for surprises.', 'On Friday, look back at what you finished before you plan again.'],
  },
  tasks: {
    title: 'Break big projects into tasks', minutes: 1, icon: 'folder', tone: 'blue', cta: 'Create a project', to: { name: 'new-project', view: '1' },
    text: ['Start with the result you want, and write it as one sentence.', 'Ask what has to be true just before that result. Repeat until each step fits in one sitting.', 'Give every task a due date and a priority, so the next step is always clear.'],
  },
  routine: {
    title: 'Build a routine that lasts', minutes: 1, icon: 'repeat', tone: 'green', cta: 'Create a routine', to: { name: 'new-routine', view: '1' },
    text: ['Make the first version small enough to do on a bad day.', 'Attach it to something you already do, such as your morning coffee.', 'Track it for two weeks before you add anything new.', 'Missing one day is fine. Try not to miss two.'],
  },
  notes: {
    title: 'Write notes you can find again', minutes: 1, icon: 'journal', tone: 'purple', cta: 'Write a note', to: { name: 'new-note' },
    text: ['Give each note a title that says what it is about.', 'Add one or two tags, and use the same tags each time.', 'If a note has a date or a place in it, PlanPerfect finds it and offers to add it to your calendar.'],
  },
}

export function Resources() {
  const nav = useNav()
  const open = (id: string) => nav.push({ name: 'guide', id })
  return (
    <Screen title="Resources" back={false} tab="resources">
      <button className="card feature" onClick={() => open('week')}>
        <Badge tone="green">Start here</Badge>
        <strong>{GUIDES.week.title}</strong>
        <span className="soft">A simple Sunday habit that keeps projects, tasks and routines in view.</span>
      </button>
      <Section title="Guides">
        {['tasks', 'routine', 'notes'].map((id) => (
          <RowCard key={id} icon={GUIDES[id].icon} tone={GUIDES[id].tone} title={GUIDES[id].title} text={`${GUIDES[id].minutes} min read`} onClick={() => open(id)} />
        ))}
      </Section>
      <Section title="Support">
        <RowCard icon="help" tone="orange" title="Help center" text="Answers to common questions" onClick={() => nav.push({ name: 'help' })} />
        <RowCard icon="chat" tone="blue" title="Contact us" text="Tell us what happened" onClick={() => nav.push({ name: 'contact' })} />
      </Section>
    </Screen>
  )
}

export function GuideScreen() {
  const nav = useNav()
  const g = GUIDES[nav.route.id ?? '']
  if (!g) return <Missing />
  return (
    <Screen title="Guide" tab="resources">
      <div className="stack">
        <Circle icon={g.icon} tone={g.tone} />
        <h2>{g.title}</h2>
        <p className="soft">{g.minutes} min read</p>
      </div>
      <Card className="article">{g.text.map((t) => <p key={t}>{t}</p>)}</Card>
      <Section title="Try it"><RowCard icon="plus" tone="green" title={g.cta} text="Open in PlanPerfect" onClick={() => nav.push(g.to)} /></Section>
    </Screen>
  )
}

const HELP = [
  ['How do I change a due date?', 'Open the task, choose Edit, and pick a new date.'],
  ['Where is my planner saved?', 'On this device, in this browser. It is not sent anywhere, so another phone starts empty.'],
  ['Why did a reminder not arrive?', 'Reminders appear while PlanPerfect is open. Check that the switch next to the reminder is on, and that quiet hours are off.'],
  ['How do I delete a note?', 'Open the note and choose Delete. You confirm before it is removed.'],
  ['How do I start with an empty planner?', 'Open Profile, then Settings, and choose Start empty.'],
]

export function Help() {
  const nav = useNav()
  return (
    <Screen title="Help center" tab="resources">
      {HELP.map(([q, a]) => <Card key={q} className="stack"><h2 className="h-small">{q}</h2><p className="soft">{a}</p></Card>)}
      <RowCard icon="chat" tone="blue" title="Still stuck? Contact us" text="Tell us what happened" onClick={() => nav.push({ name: 'contact' })} />
    </Screen>
  )
}

export function Contact() {
  const nav = useNav()
  const [d, set] = useDraft('contact', () => ({ subject: '', message: '' }))
  const [tried, setTried] = useState(false)
  return (
    <Screen
      title="Contact us"
      footer={<Button onClick={() => {
        if (!d.subject.trim() || !d.message.trim()) return setTried(true)
        clearDraft('contact')
        nav.replace({ name: 'contact-sent' }, 'push')
      }}>Send message</Button>}
    >
      <Card className="form">
        <Field label="Subject" value={d.subject} onChange={(subject) => set({ subject })} placeholder="What is it about?" error={tried && !d.subject.trim() ? 'Add a subject.' : ''} />
        <Field label="Message" rows={4} value={d.message} onChange={(message) => set({ message })} placeholder="Tell us what happened" error={tried && !d.message.trim() ? 'Write a message.' : ''} />
        <p className="hint">This is a demo without a support team, so the message is not sent.</p>
      </Card>
    </Screen>
  )
}

export function ContactSent() {
  const nav = useNav()
  const go = () => nav.reset({ name: 'resources' })
  return <Success title="That’s how it works" text="This is where your message would go to the support team. In this demo nothing was sent." onBack={go} footer={<Button onClick={go}>Back to Resources</Button>} />
}

/* ---------- Profile ---------- */

export function Profile() {
  const nav = useNav()
  const { user } = useStore()
  const rows: [string, Tone, string, string, string][] = [
    ['pencil', 'blue', 'Edit profile', 'Name and email', 'edit-profile'], ['gear', 'purple', 'Settings', 'Notifications, privacy and more', 'settings'],
    ['graph', 'orange', 'Analytics', 'Tasks, focus time and progress', 'analytics'], ['help', 'green', 'Help center', 'Answers to common questions', 'help'],
  ]
  return (
    <Screen title="Profile" footer={<Button kind="plain" onClick={() => { signOut(); nav.reset({ name: 'welcome' }) }}>Log out</Button>}>
      <Card className="who"><Avatar size={72} /><h2>{user.name}</h2><p className="soft">{user.email}</p></Card>
      {rows.map(([icon, tone, title, text, go]) => <RowCard key={go} icon={icon} tone={tone} title={title} text={text} onClick={() => nav.push({ name: go })} />)}
    </Screen>
  )
}

export function EditProfile() {
  const nav = useNav()
  const { user } = useStore()
  const [d, set] = useDraft('profile', () => ({ name: user.name, email: user.email }))
  const [tried, setTried] = useState(false)
  const okEmail = /^\S+@\S+\.\S+$/.test(d.email.trim())
  return (
    <Screen
      title="Edit profile" onBack={() => { clearDraft('profile'); nav.back() }}
      footer={<Button onClick={() => {
        if (!d.name.trim() || !okEmail) return setTried(true)
        update((s) => { s.user.name = d.name.trim(); s.user.email = d.email.trim() })
        clearDraft('profile')
        nav.replace({ name: 'profile-saved' }, 'push')
      }}>Save changes</Button>}
    >
      <Card className="form">
        <Field label="Full name" value={d.name} onChange={(name) => set({ name })} placeholder="Your name" autoComplete="name" error={tried && !d.name.trim() ? 'Enter your name.' : ''} />
        <Field label="Email" icon="envelope" type="email" value={d.email} onChange={(email) => set({ email })} placeholder="name@example.com" autoComplete="email" error={tried && !okEmail ? 'Enter an email like name@example.com.' : ''} />
      </Card>
    </Screen>
  )
}

export function ProfileSaved() {
  const nav = useNav()
  return <Success title="Profile updated" text="Your changes are saved" footer={<Button onClick={nav.back}>Back to profile</Button>} />
}

export function SettingsScreen() {
  const nav = useNav()
  const { settings } = useStore()
  const [asking, setAsking] = useState<'sample' | 'empty' | null>(null)
  const line = (key: keyof Settings, icon: string, tone: Tone, title: string, text: string) => (
    <Row icon={icon} tone={tone} title={title} text={text} end={<Toggle label={title} on={settings[key]} onChange={(v) => update((s) => { s.settings[key] = v })} />} />
  )
  return (
    <Screen title="Settings">
      {isUnsaved() && <p className="alert" role="alert">Your last change could not be saved on this device. Private browsing or full storage can cause this.</p>}
      <Card className="rows">
        <h2 className="h-small">Notifications</h2>
        {line('reminders', 'bell', 'purple', 'Reminders', 'Tasks, notes and routines')}
        {line('dueDates', 'calendar-check', 'blue', 'Due dates', 'The day before')}
        {line('quietHours', 'moon', 'gray', 'Quiet hours', '10:00 PM to 7:00 AM')}
      </Card>
      <Card className="rows">
        <h2 className="h-small">Privacy</h2>
        {line('privateProjects', 'eye', 'orange', 'Private projects', 'New projects start private')}
      </Card>
      <RowCard icon="lock" tone="red" title="Change password" text="See the steps of the demo" onClick={() => nav.push({ name: 'new-password' })} />
      <Section title="Planner content">
        <RowCard icon="eraser" tone="gray" title="Start empty" text="Clear everything and begin your own" onClick={() => setAsking('empty')} />
        <RowCard icon="journal" tone="teal" title="Load sample content" text="Fictional projects, notes and routines" onClick={() => setAsking('sample')} />
      </Section>
      {asking && (
        <Confirm
          title={asking === 'empty' ? 'Start with an empty planner?' : 'Load the sample content?'} text="Everything in your planner now will be replaced. You can’t undo this."
          yes={asking === 'empty' ? 'Clear my planner' : 'Load sample'} no="Keep my planner" onClose={() => setAsking(null)}
          onYes={() => { replaceContent(asking); nav.reset({ name: 'home' }) }}
        />
      )}
    </Screen>
  )
}
