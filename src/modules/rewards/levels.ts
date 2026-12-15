/** Total XP needed to reach `level` (level 1 needs 0). */
export function xpForLevel(level: number): number {
  return level <= 1 ? 0 : Math.round(150 * Math.pow(level - 1, 1.8))
}

export function levelFor(xp: number): { level: number; into: number; span: number } {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  const base = xpForLevel(level)
  return { level, into: xp - base, span: xpForLevel(level + 1) - base }
}

export interface Stage {
  index: number
  name: string
  minLevel: number
  blurb: string
}

export const STAGES: Stage[] = [
  { index: 0, name: 'Egg', minLevel: 1, blurb: 'Something stirs inside. Feed it with effort.' },
  { index: 1, name: 'Hatchling', minLevel: 3, blurb: 'Out of the shell and hungry for more.' },
  { index: 2, name: 'Drakeling', minLevel: 6, blurb: 'Wings are coming in. Keep the fires burning.' },
  { index: 3, name: 'Drake', minLevel: 10, blurb: 'Horns sharpen with every session.' },
  { index: 4, name: 'Wyvern', minLevel: 15, blurb: 'Takes to the sky. Consistency made this.' },
  { index: 5, name: 'Wyrm', minLevel: 20, blurb: 'Breathes fire. Few get this far.' },
  { index: 6, name: 'Elder Wyrm', minLevel: 30, blurb: 'Legend. The hoard is earned.' },
]

export function stageFor(level: number): Stage {
  let s = STAGES[0]
  for (const st of STAGES) if (level >= st.minLevel) s = st
  return s
}
