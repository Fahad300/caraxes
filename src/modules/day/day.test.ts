import { describe, expect, it } from 'vitest'
import { ev, logOf } from '../../test/helpers'
import { activityXp } from '../activity/kinds'
import { activityRewards } from '../activity/rewards'
import { effectiveDay, programDayByKey } from '../training/program'
import { sessionsOn } from '../training/stats'
import '../activity/events'
import './events'
import { morningStreak } from './stats'

describe('custom exercises', () => {
  it('slot into the plan by phase and disappear when removed', () => {
    const added = ev('training.exerciseAdded', '2026-12-15', {
      session: 'push',
      exercise: 'custom-dips',
      name: 'Dips',
      phase: 'Compound',
      target: 'Chest, triceps',
      sets: 3,
      reps: [8, 12],
    })
    const push = programDayByKey('push')!
    const withDips = effectiveDay(push, logOf([added]))
    const names = withDips.exercises.map((e) => e.name)
    expect(names.indexOf('Dips')).toBeGreaterThan(names.indexOf('Standing shoulder press (straight bar)'))
    expect(names.indexOf('Dips')).toBeLessThan(names.indexOf('Pec fly'))
    const removed = effectiveDay(push, logOf([added, ev('core.deleted', '2026-12-15', { target: added.id })]))
    expect(removed.exercises.map((e) => e.name)).not.toContain('Dips')
  })
})

describe('gym sessions', () => {
  it('start at Start gym, or the first set when it was skipped', () => {
    const started = ev('training.started', '2026-12-15', { session: 'push' })
    const set = ev('training.set', '2026-12-15', { session: 'lower-a', exercise: 'leg-press', name: 'Leg press', weight: 120, reps: 8 })
    const s = sessionsOn(logOf([started, set]), '2026-12-15')
    expect(s.find((x) => x.session === 'push')?.startedAt).toBe(started.ts)
    expect(s.find((x) => x.session === 'lower-a')?.startedAt).toBe(set.ts)
  })
})

describe('activities', () => {
  it('give cardio more XP than social games, with caps', () => {
    expect(activityXp('padel', 45)).toBe(90)
    expect(activityXp('swimming', 120)).toBe(120)
    expect(activityXp('snooker', 90)).toBe(30)
    const log = logOf([ev('activity.session', '2026-12-15', { kind: 'badminton', startedAt: '2026-12-15T15:00:00Z', durationMin: 30 })])
    expect(activityRewards.grants(log)[0].xp).toBe(60)
  })
})

describe('morning flame', () => {
  it('counts consecutive check-ins', () => {
    const log = logOf(['2026-12-13', '2026-12-14', '2026-12-15'].map((d) => ev('day.checkin', d, { energy: 4 })))
    expect(morningStreak(log, '2026-12-15')).toBe(3)
    expect(morningStreak(log, '2026-12-17')).toBe(0)
  })
})
