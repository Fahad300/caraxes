import { describe, expect, it } from 'vitest'
import { ev, logOf } from '../../test/helpers'
import { nextTarget } from './overload'
import { exerciseById } from './program'
import { personalRecords, trainingStreak } from './stats'

const bench = exerciseById('bench-press')!
const set = (day: string, weight: number, reps: number) => ev('training.set', day, { session: 'push', exercise: 'bench-press', name: 'Bench press', weight, reps })

describe('progressive overload', () => {
  it('adds reps inside the range first', () => {
    const last = [set('2026-12-07', 70, 8), set('2026-12-07', 70, 8), set('2026-12-07', 70, 7), set('2026-12-07', 70, 7)]
    expect(nextTarget(bench, last)).toMatchObject({ weight: 70, reps: 9 })
  })
  it('adds weight once every set hits the top', () => {
    const last = [1, 2, 3, 4].map(() => set('2026-12-07', 70, 10))
    expect(nextTarget(bench, last)).toMatchObject({ weight: 72.5, reps: 6 })
  })
})

describe('personal records', () => {
  it('flags sets that beat every earlier set', () => {
    const a = set('2026-12-01', 70, 8)
    const b = set('2026-12-08', 70, 9)
    const c = set('2026-12-08', 65, 8)
    expect(personalRecords([a, b, c]).map((s) => s.id)).toEqual([b.id])
  })
})

describe('training flame', () => {
  it('skips weekends and waits for today', () => {
    // Thu 10, Fri 11, Mon 14 done; today is Tue 15, not yet done.
    const log = logOf(['2026-12-10', '2026-12-11', '2026-12-14'].map((d) => ev('training.finished', d, { session: 'push' })))
    expect(trainingStreak(log, '2026-12-15')).toBe(3)
  })
  it('breaks on a missed weekday', () => {
    const log = logOf(['2026-12-10', '2026-12-14'].map((d) => ev('training.finished', d, { session: 'push' })))
    expect(trainingStreak(log, '2026-12-15')).toBe(1)
  })
})
