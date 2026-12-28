import { useSyncExternalStore } from 'react'
import { today } from './dates'
import { deleteFile } from './files'
import { elapsed, uid } from './logic'
import { emptyState, sampleState } from './sample'
import type { Activity, Priority, State, Task, Timer } from './types'

const KEY = 'planperfect.v1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw) as State
      if (saved.version === 1) return { ...emptyState(), ...saved }
    }
  } catch {
    /* Private windows can block storage. The app then works until it is closed. */
  }
  return emptyState()
}

let state = load()
let saveFailed = false
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch {
    saveFailed = true
  }
  listeners.forEach((l) => l())
}

export const getState = () => state
/** True when the last change could not be written to this device. */
export const isUnsaved = () => saveFailed

/** Changes a copy of the state, then saves it on this device. */
export function update(change: (draft: State) => void) {
  const draft = structuredClone(state)
  change(draft)
  commit(draft)
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

// Keeps two open tabs in step.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  state = load()
  listeners.forEach((l) => l())
})

/* ---------- Account and content ---------- */

/** Swaps the planner content and keeps the person signed in. */
export function replaceContent(kind: 'sample' | 'empty') {
  state.projects.forEach((p) => p.files.forEach((f) => !f.text && void deleteFile(f.id)))
  const next = kind === 'sample' ? sampleState() : emptyState()
  commit({
    ...next, signedIn: state.signedIn, hasAccount: state.hasAccount, settings: state.settings,
    user: state.user.name ? state.user : next.user,
  })
}

export function signIn(user: State['user'], content: 'keep' | 'sample' = 'keep') {
  const next = content === 'sample' ? sampleState() : structuredClone(state)
  commit({ ...next, user, signedIn: true, hasAccount: !user.sample })
}

export const signOut = () =>
  update((s) => {
    s.signedIn = false
  })

/* ---------- Tasks ---------- */

export const newTask = (t: Partial<Task> & { title: string; priority: Priority }): Task => ({
  id: uid(), projectId: null, description: '', due: null, doneAt: null, subtasks: [],
  remind: true, tracked: 0, ...t,
})

export function log(s: State, projectId: string | null, kind: Activity['kind'], text: string) {
  s.projects
    .find((p) => p.id === projectId)
    ?.activity.unshift({ id: uid(), kind, text, at: Date.now() })
}

export function setTaskDone(id: string, done: boolean) {
  update((s) => {
    const t = s.tasks.find((x) => x.id === id)
    if (!t) return
    t.doneAt = done ? Date.now() : null
    if (done) log(s, t.projectId, 'done', `${t.title} completed`)
    const p = s.projects.find((x) => x.id === t.projectId)
    if (!p) return
    const open = s.tasks.some((x) => x.projectId === p.id && !x.doneAt)
    if (!open && !p.completedAt) {
      p.completedAt = Date.now()
      log(s, p.id, 'done', 'Project completed')
    } else if (open) p.completedAt = null
  })
}

/** A project with new open work is active again. */
export function addTask(task: Task) {
  update((s) => {
    s.tasks.push(task)
    const p = s.projects.find((x) => x.id === task.projectId)
    if (p) {
      p.completedAt = null
      log(s, p.id, 'created', `${task.title} added`)
    }
  })
}

export function toggleRoutine(id: string, on?: boolean) {
  update((s) => {
    const r = s.routines.find((x) => x.id === id)
    if (!r) return
    const has = r.doneDates.includes(today())
    if (on ?? !has) {
      if (!has) r.doneDates.push(today())
    } else r.doneDates = r.doneDates.filter((d) => d !== today())
  })
}

/* ---------- Timer ---------- */

export function startTimer(kind: Timer['kind'], refId: string, total: number | null) {
  // Starting another timer keeps the time already collected by the first one.
  if (state.timer) stopTimer()
  update((s) => {
    s.timer = { kind, refId, total, banked: 0, startedAt: Date.now() }
  })
}

export function pauseTimer(paused: boolean) {
  update((s) => {
    if (!s.timer) return
    s.timer.banked = elapsed(s.timer)
    s.timer.startedAt = paused ? null : Date.now()
  })
}

/** Saves the timer's time and returns it in seconds. */
export function stopTimer(): number {
  const t = state.timer
  if (!t) return 0
  const seconds = Math.round(elapsed(t))
  update((s) => {
    s.timer = null
    if (seconds < 1) return
    s.focus.push({ id: uid(), at: Date.now(), seconds, kind: t.kind })
    const task = t.kind === 'task' && s.tasks.find((x) => x.id === t.refId)
    if (task) task.tracked += seconds
  })
  return seconds
}
