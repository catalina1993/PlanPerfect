import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getState } from './store'

export type Tab = 'home' | 'plan' | 'journal' | 'resources'
export interface Route {
  name: string
  id?: string
  /** Extra detail for a screen, such as the chosen tab. */
  view?: string
  key: number
}
export type To = Omit<Route, 'key'>
type Motion = 'push' | 'back' | 'fade'

interface Nav {
  route: Route
  motion: Motion
  canGoBack: boolean
  push(to: To): void
  /** Takes the place of the current screen, so Back skips it. */
  replace(to: To, motion?: Motion): void
  back(): void
  /** Starts again from a main screen, optionally with one screen on top. */
  reset(to: To, then?: To): void
}

const Ctx = createContext<Nav>(null!)
export const useNav = () => useContext(Ctx)

const SAVE = 'planperfect.nav'
let nextKey = 1
const withKey = (to: To): Route => ({ ...to, key: nextKey++ })

/** Open pop-ups, newest last. Back closes these before it leaves a screen. */
const popups: (() => void)[] = []
export function useBackCloses(close: () => void) {
  const ref = useRef(close)
  ref.current = close
  useEffect(() => {
    const entry = () => ref.current()
    popups.push(entry)
    return () => {
      popups.splice(popups.indexOf(entry), 1)
    }
  }, [])
}

function restore(): Route[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVE) ?? 'null') as Route[] | null
    if (saved?.length && getState().signedIn) return saved.map(withKey)
  } catch {
    /* start fresh */
  }
  return [withKey({ name: getState().signedIn ? 'home' : 'welcome' })]
}

/** Scroll positions of the screens in the stack, so Back returns to the same place. */
export const scrolls = new Map<number, number>()

export function NavProvider({ children }: { children: ReactNode }) {
  const [{ stack, motion }, set] = useState<{ stack: Route[]; motion: Motion }>(() => ({
    stack: restore(),
    motion: 'fade',
  }))

  const depth = useRef(stack.length)
  depth.current = stack.length

  useEffect(() => {
    try {
      sessionStorage.setItem(SAVE, JSON.stringify(stack))
    } catch {
      /* the app still works without it */
    }
  }, [stack])

  // The phone's own Back button closes a pop-up or goes back one screen.
  useEffect(() => {
    const guard = () => {
      try {
        history.pushState({ planperfect: true }, '')
      } catch {
        /* some viewers do not allow it */
      }
    }
    guard()
    const onPop = () => {
      const top = popups[popups.length - 1]
      // Nothing left to close or go back to, so let the phone leave the app.
      if (!top && depth.current < 2) return history.back()
      guard()
      if (top) top()
      else set((s) => (s.stack.length > 1 ? { stack: s.stack.slice(0, -1), motion: 'back' } : s))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const nav = useMemo<Nav>(() => {
    const route = stack[stack.length - 1]
    return {
      route,
      motion,
      canGoBack: stack.length > 1,
      push: (to) => set((s) => ({ stack: [...s.stack, withKey(to)], motion: 'push' })),
      replace: (to, m = 'fade') =>
        set((s) => ({ stack: [...s.stack.slice(0, -1), withKey(to)], motion: m })),
      back: () =>
        set((s) =>
          s.stack.length > 1
            ? { stack: s.stack.slice(0, -1), motion: 'back' }
            : { stack: [withKey({ name: getState().signedIn ? 'home' : 'welcome' })], motion: 'back' },
        ),
      reset: (to, then) =>
        set({ stack: then ? [withKey(to), withKey(then)] : [withKey(to)], motion: then ? 'push' : 'fade' }),
    }
  }, [stack, motion])

  return <Ctx.Provider value={nav}>{children}</Ctx.Provider>
}
