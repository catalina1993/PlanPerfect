import { useEffect, useRef, useState, type ComponentType } from 'react'
import { today } from './dates'
import { Icon } from './icons'
import { elapsed, isQuiet, upcomingAlerts, type Alert } from './logic'
import { NavProvider, useNav, type To } from './nav'
import * as Auth from './screens/auth'
import * as H from './screens/home'
import * as J from './screens/journal'
import * as M from './screens/more'
import * as Pl from './screens/plan'
import * as P from './screens/projects'
import * as T from './screens/tasks'
import { getState, stopTimer, toggleRoutine, update, useStore } from './store'
import { Circle, timerName } from './ui'

const SCREENS: Record<string, ComponentType> = {
  welcome: Auth.Welcome, 'sign-up': Auth.SignUp, 'account-ready': Auth.AccountReady, 'log-in': Auth.LogIn, forgot: Auth.Forgot,
  'check-email': Auth.CheckEmail, 'new-password': Auth.NewPassword, 'password-updated': Auth.PasswordUpdated,
  home: H.Home, notifications: H.Notifications, calendar: H.Calendar, meeting: H.Meeting, analytics: H.Analytics,
  projects: P.Projects, 'all-projects': P.AllProjects, project: P.ProjectScreen, 'new-project': P.NewProject, 'project-created': P.ProjectCreated,
  'project-settings': P.ProjectSettingsScreen, uploaded: P.Uploaded, file: P.FileScreen,
  'new-task': T.NewTask, 'task-added': T.TaskAdded, task: T.TaskScreen, 'edit-task': T.EditTask, 'task-done': T.TaskDone, timer: T.TimerScreen, 'timer-done': T.TimerDone,
  journal: J.Journal, 'new-note': J.NoteForm, 'edit-note': J.NoteForm, 'note-saved': J.NoteSaved, note: J.NoteScreen, draw: J.Draw, map: J.MapScreen,
  'diary-entry': J.DiaryEntryScreen, list: J.ListScreen,
  plan: Pl.Plan, 'new-routine': Pl.NewRoutine, 'routine-saved': Pl.RoutineSaved, routine: Pl.RoutineScreen, 'edit-routine': Pl.EditRoutine,
  'new-reminder': Pl.ReminderForm, reminder: Pl.ReminderForm, 'reminder-saved': Pl.ReminderSaved,
  resources: M.Resources, guide: M.GuideScreen, help: M.Help, contact: M.Contact, 'contact-sent': M.ContactSent,
  profile: M.Profile, 'edit-profile': M.EditProfile, 'profile-saved': M.ProfileSaved, settings: M.SettingsScreen,
}

type Banner = Pick<Alert, 'key' | 'title' | 'detail' | 'icon' | 'tone' | 'go'>

/** Shows reminders on time and ends timers, on whichever screen the person is. */
function useClockwork(show: (b: Banner) => void) {
  const nav = useNav()
  const ref = useRef({ nav, show })
  ref.current = { nav, show }
  useEffect(() => {
    const check = () => {
      const s = getState()
      if (!s.signedIn) return
      const t = s.timer
      if (t && t.total !== null && elapsed(t) >= t.total) {
        const title = `${timerName(s, t)} is over`
        const seconds = stopTimer()
        if (t.kind === 'routine') toggleRoutine(t.refId, true)
        const go: To = { name: 'timer-done', id: t.refId, view: `${t.kind}:${seconds}` }
        if (ref.current.nav.route.name === 'timer') ref.current.nav.replace(go, 'push')
        else ref.current.show({ key: 'timer', title, detail: 'Well done', icon: 'stopwatch', tone: 'green', go })
        return
      }
      if (s.settings.quietHours && isQuiet(new Date())) return
      const now = Date.now()
      const due = upcomingAlerts(s, today()).find((a) => a.at <= now && a.at > now - 5 * 60_000 && !s.alerted.includes(a.key))
      if (!due) return
      update((d) => { d.alerted = [...d.alerted, due.key].slice(-200) })
      ref.current.show(due)
    }
    const id = setInterval(check, 1000)
    return () => clearInterval(id)
  }, [])
}

function Phone() {
  const nav = useNav()
  const [banner, setBanner] = useState<Banner | null>(null)
  useClockwork(setBanner)
  useEffect(() => {
    if (!banner) return
    const t = setTimeout(() => setBanner(null), 12_000)
    return () => clearTimeout(t)
  }, [banner])
  const Current = SCREENS[nav.route.name] ?? H.Home
  return (
    <div className="phone">
      <StatusBar />
      <div id="screens"><Current key={nav.route.key} /></div>
      <div id="overlays" />
      <div className="banner-spot" role="status">
        {banner && (
          <div className="banner">
            <button className="row-main" onClick={() => { setBanner(null); nav.push(banner.go) }}>
              <Circle icon={banner.icon} tone={banner.tone} />
              <span className="row-text"><strong>{banner.title}</strong><span>{banner.detail}</span></span>
            </button>
            <button className="icon-btn" aria-label="Dismiss" onClick={() => setBanner(null)}><Icon name="x" size={14} /></button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Only for the phone drawn on a computer screen. A real phone has its own. */
function StatusBar() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 5000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="status" aria-hidden="true">
      <b>{time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M/, '')}</b>
      <i />
      <svg width="68" height="13" viewBox="0 0 68 13" fill="currentColor">
        <rect x="0" y="8" width="3" height="5" rx="1" /><rect x="5" y="6" width="3" height="7" rx="1" /><rect x="10" y="3" width="3" height="10" rx="1" /><rect x="15" y="0" width="3" height="13" rx="1" />
        <path d="M31.5 2.6c2.4 0 4.6 1 6.2 2.5l1.2-1.3A10.7 10.7 0 0 0 31.500.8c-2.900 0-5.500 1.100-7.400 3l1.200 1.300a8.900 8.900 0 0 1 6.200-2.500zm0 4.200c1.300 0 2.500.5 3.400 1.300l1.200-1.300a6.700 6.700 0 0 0-9.200 0l1.200 1.300c.9-.8 2.100-1.300 3.400-1.300zm0 3.500-1.900 1 1.900 1.700 1.900-1.700z" />
        <rect x="43.500" y=".5" width="21" height="12" rx="3.500" fill="none" stroke="currentColor" opacity=".4" /><rect x="45" y="2" width="18" height="9" rx="2" /><rect x="66" y="4.500" width="1.500" height="4" rx=".7" opacity=".5" />
      </svg>
    </div>
  )
}

/** The text beside the phone on a computer. */
function Beside() {
  const nav = useNav()
  const { signedIn } = useStore()
  const flows: { title: string; text: string; icon: string; tone: 'blue' | 'purple' | 'orange'; to: To }[] = [
    { title: 'Start a project', text: 'Dates, tasks and settings in four steps', icon: 'folder', tone: 'blue', to: { name: 'new-project', view: '1' } },
    { title: 'Write a note for later', text: 'Mention a day and it can go on the calendar', icon: 'journal', tone: 'purple', to: { name: 'new-note' } },
    { title: 'Set up a weekly routine', text: 'Choose the days once, then check it off', icon: 'repeat', tone: 'orange', to: { name: 'new-routine', view: '1' } },
  ]
  return (
    <aside className="beside" aria-label="About this app">
      <Auth.Logo />
      <p className="intro">A planner for projects, notes and routines. Use it like a phone: tap, type and scroll.</p>
      {signedIn && (
        <div className="try">
          <h2>Three things to try</h2>
          {flows.map((f) => (
            <button key={f.title} onClick={() => nav.reset({ name: 'home' }, f.to)}>
              <Circle icon={f.icon} tone={f.tone} /><span className="row-text"><strong>{f.title}</strong><span>{f.text}</span></span>
            </button>
          ))}
        </div>
      )}
      <p className="soft">All sample content is fictional. What you type stays in this browser.</p>
    </aside>
  )
}

export function App() {
  return (
    <NavProvider>
      <div className="stage"><Beside /><Phone /></div>
    </NavProvider>
  )
}
