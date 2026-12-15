import { describe, expect, it } from 'vitest'
import { ev, logOf } from '../../test/helpers'
import { bodyRewards } from '../body/rewards'
import { dietRewards } from '../diet/rewards'
import { trainingRewards } from '../training/rewards'
import { computeRewards } from './engine'
import { levelFor, stageFor, xpForLevel } from './levels'

const sources = [trainingRewards, dietRewards, bodyRewards]

describe('levels', () => {
  it('are monotonic and map to stages', () => {
    for (let l = 1; l < 40; l++) expect(xpForLevel(l + 1)).toBeGreaterThan(xpForLevel(l))
    expect(levelFor(0).level).toBe(1)
    expect(levelFor(xpForLevel(10)).level).toBe(10)
    expect(stageFor(1).name).toBe('Egg')
    expect(stageFor(10).name).toBe('Drake')
    expect(stageFor(35).name).toBe('Elder Wyrm')
  })
})

describe('computeRewards', () => {
  it('awards XP, achievements and honours deletions', () => {
    const meal = ev('diet.meal', '2026-12-15', { name: 'Chicken', kcal: 700, protein: 90 })
    const meal2 = ev('diet.meal', '2026-12-15', { name: 'Shake', kcal: 400, protein: 85 })
    const deleted = ev('body.weight', '2026-12-15', { kg: 100 })
    const events = [
      ev('core.setting', '2026-12-15', { key: 'body.startWeight', value: 97 }),
      ev('body.weight', '2026-12-14', { kg: 94 }),
      deleted,
      ev('core.deleted', '2026-12-15', { target: deleted.id }),
      ev('training.set', '2026-12-15', { session: 'push', exercise: 'bench-press', name: 'Bench', weight: 70, reps: 8 }),
      ev('training.finished', '2026-12-15', { session: 'push' }),
      meal,
      meal2,
    ]
    const r = computeRewards(logOf(events), sources, '2026-12-15')
    // 100 session + 5 set + 10 meals + 50 protein + 30 kcal + 10 weigh-in
    expect(r.xp).toBe(205)
    const earned = r.achievements.filter((a) => a.day).map((a) => a.id)
    expect(earned).toEqual(expect.arrayContaining(['first-flame', 'first-feast', 'first-weigh', 'shed-3']))
    expect(earned).not.toContain('shed-5')
    expect(r.streaks.find((s) => s.id === 'protein')?.days).toBe(1)
  })
})
