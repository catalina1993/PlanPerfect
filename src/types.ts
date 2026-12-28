export type Priority = 'high' | 'medium' | 'low'
export type Tone = 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'gray' | 'teal'
export type DayPart = 'morning' | 'afternoon' | 'evening'
export type Repeat = 'daily' | 'weekly' | 'once'

/** Dates are local `YYYY-MM-DD` strings and times are local 24-hour `HH:MM` strings. */
export type DateStr = string
export type TimeStr = string

export interface CheckItem {
  id: string
  text: string
  done: boolean
}

export interface ProjectSettings {
  taskReminders: boolean
  deadlineAlerts: boolean
  remindBefore: number
  repeatEvery: number
  private: boolean
  autoSchedule: boolean
  smartProgress: boolean
}

export interface ProjectFile {
  id: string
  name: string
  size: number
  addedAt: number
  mime: string
  /** Sample files carry their text; uploaded files live in IndexedDB under `id`. */
  text?: string
}

export interface Activity {
  id: string
  kind: 'done' | 'upload' | 'comment' | 'people' | 'created' | 'note'
  text: string
  at: number
}

export interface Project {
  id: string
  name: string
  description: string
  goals: string
  start: DateStr
  end: DateStr
  type: 'work' | 'personal'
  priority: Priority
  color: string
  settings: ProjectSettings
  completedAt: number | null
  createdAt: number
  files: ProjectFile[]
  activity: Activity[]
}

export interface Task {
  id: string
  projectId: string | null
  title: string
  description: string
  priority: Priority
  due: DateStr | null
  doneAt: number | null
  subtasks: CheckItem[]
  remind: boolean
  /** Seconds tracked with the time tracker. */
  tracked: number
}

export interface Picture {
  id: string
  src: string
  alt: string
}

export interface Note {
  id: string
  title: string
  body: string
  checklist: CheckItem[]
  createdAt: number
  tags: string[]
  pictures: Picture[]
  remind: boolean
  onCalendar: boolean
  icon: string
  tone: Tone
}

export interface DiaryEntry {
  id: string
  date: DateStr
  mood: 'good' | 'okay' | 'hard'
  title: string
  body: string
}

export interface List {
  id: string
  name: string
  icon: string
  tone: Tone
  items: CheckItem[]
}

export interface RoutineStep {
  id: string
  text: string
  minutes: number
}

export interface Routine {
  id: string
  name: string
  description: string
  part: DayPart
  repeat: Repeat
  days: number[]
  start: DateStr
  time: TimeStr
  duration: number
  steps: RoutineStep[]
  remind: boolean
  repeatUntilDone: boolean
  note: string
  picture: Picture | null
  color: string
  icon: string
  tone: Tone
  doneDates: DateStr[]
}

export interface Reminder {
  id: string
  title: string
  date: DateStr
  time: TimeStr
  repeat: Repeat
  on: boolean
  icon: string
  tone: Tone
}

export interface Meeting {
  id: string
  title: string
  description: string
  label: 'High' | 'Medium' | 'Personal'
  date: DateStr
  start: TimeStr
  end: TimeStr
  people: string
  remind: boolean
}

export interface FocusSession {
  id: string
  at: number
  seconds: number
  kind: 'focus' | 'task' | 'routine'
}

export interface Timer {
  kind: 'focus' | 'task' | 'routine'
  /** Task or routine id; empty for a focus timer. */
  refId: string
  /** Seconds to count down from, or null to count up. */
  total: number | null
  /** Seconds collected before the last pause. */
  banked: number
  /** When it was last started, or null while paused. */
  startedAt: number | null
}

export interface Settings {
  reminders: boolean
  dueDates: boolean
  quietHours: boolean
  privateProjects: boolean
}

export interface State {
  version: 1
  signedIn: boolean
  hasAccount: boolean
  user: { name: string; email: string; sample: boolean }
  settings: Settings
  projects: Project[]
  tasks: Task[]
  notes: Note[]
  diary: DiaryEntry[]
  lists: List[]
  routines: Routine[]
  reminders: Reminder[]
  meetings: Meeting[]
  focus: FocusSession[]
  timer: Timer | null
  /** Minutes last chosen for a custom focus timer. */
  customMinutes: number
  /** Tags the person typed themselves. */
  tags: string[]
  /** Keys of alerts already shown, so each one appears once. */
  alerted: string[]
}
