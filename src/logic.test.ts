import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, dueWord, hms, minutesText, monthGrid } from './dates'
import { elapsed, occursOn, projectProgress, readNote, repeatText, spreadDates, stepLength, streak } from './logic'
import { sampleState } from './sample'
import type { Routine } from './types'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2025, 6, 17, 9, 41)) // Thursday, July 17
})
afterEach(() => vi.useRealTimers())

describe('dates', () => {
  it('crosses months and years', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
  })
  it('lays out July 2025 from Tuesday', () => {
    const g = monthGrid(2025, 6)
    expect(g[0].slice(0, 3)).toEqual([null, null, '2025-07-01'])
    expect(g).toHaveLength(5)
  })
  it('says dates in words', () => {
    expect(dueWord('2025-07-18')).toBe('tomorrow')
    expect(dueWord('2025-07-21')).toBe('Monday')
    expect(dueWord('2025-07-25')).toBe('Jul 25')
    expect(minutesText(400)).toBe('6 h 40 min')
    expect(hms(4365)).toBe('01:12:45')
  })
})

describe('reading a note', () => {
  it('finds the day, time, place and phone', () => {
    const f = readNote(
      'Add doctor appointment to calendar Thursday at 1:00 PM.\n\nLocation: 12 Sample Street, Virginia Beach\n\nPhone: 757-555-0136',
      '2025-07-17',
    )
    expect(f).toEqual({
      date: '2025-07-24', time: '13:00', place: '12 Sample Street, Virginia Beach', phone: '757-555-0136',
    })
  })
  it('understands month names, tomorrow and 12 AM', () => {
    expect(readNote('Dinner on Aug 3 at 7pm', '2025-07-17')).toMatchObject({ date: '2025-08-03', time: '19:00' })
    expect(readNote('Trip January 5', '2025-07-17').date).toBe('2026-01-05')
    expect(readNote('call tomorrow at 12 am', '2025-07-17')).toMatchObject({ date: '2025-07-18', time: '00:00' })
  })
  it('leaves plain text alone', () => {
    expect(readNote('I may buy 3 books', '2025-07-17')).toEqual({ date: null, time: null, place: null, phone: null })
  })
})

describe('routines', () => {
  const r = { repeat: 'weekly', days: [1, 4], start: '2025-07-01', doneDates: ['2025-07-14', '2025-07-10', '2025-07-07'] } as unknown as Routine
  it('repeats on the chosen days only', () => {
    expect(occursOn(r, '2025-07-21')).toBe(true)
    expect(occursOn(r, '2025-07-22')).toBe(false)
    expect(occursOn(r, '2025-06-30')).toBe(false)
    expect(repeatText(r)).toBe('Monday and Thursday')
  })
  it('keeps the streak until today is missed', () => {
    expect(streak(r)).toBe(3)
    expect(streak({ ...r, doneDates: [...r.doneDates, '2025-07-17'] })).toBe(4)
    expect(streak({ ...r, doneDates: ['2025-07-10'] })).toBe(0)
  })
})

describe('projects and timers', () => {
  it('spreads tasks up to the end date', () => {
    expect(spreadDates(2, '2025-07-18', '2025-07-28')).toEqual(['2025-07-23', '2025-07-28'])
  })
  it('counts the sample project', () => {
    const s = sampleState()
    const p = projectProgress(s.projects[0], s.tasks)
    expect(p).toMatchObject({ total: 22, done: 15, left: 7 })
  })
  it('steps a custom length in fives and keeps it in range', () => {
    expect(stepLength(45, 5)).toBe(50)
    expect(stepLength(55, 5)).toBe(60)
    expect(stepLength(47, -5)).toBe(45)
    expect(stepLength(47, 5)).toBe(50)
    expect(stepLength(60, -60)).toBe(5)
    expect(stepLength(590, 60)).toBe(599)
  })

  it('stops a countdown at zero and holds a paused timer', () => {
    const now = Date.now()
    expect(elapsed({ kind: 'focus', refId: '', total: 60, banked: 50, startedAt: now - 20_000 }, now)).toBe(60)
    expect(elapsed({ kind: 'task', refId: 'x', total: null, banked: 5, startedAt: null }, now)).toBe(5)
  })
})
