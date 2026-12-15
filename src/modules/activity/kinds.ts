import type { IconName } from '../../ui/icons'

export interface ActivityKind {
  id: string
  name: string
  icon: IconName
  /** Cardio counts toward fat loss and earns more XP. Social games don't. */
  cardio: boolean
}

export const KINDS: ActivityKind[] = [
  { id: 'padel', name: 'Padel', icon: 'racket', cardio: true },
  { id: 'badminton', name: 'Badminton', icon: 'racket', cardio: true },
  { id: 'swimming', name: 'Swimming', icon: 'wave', cardio: true },
  { id: 'walk', name: 'Walk', icon: 'walk', cardio: true },
  { id: 'table-tennis', name: 'Table tennis', icon: 'pingpong', cardio: false },
  { id: 'snooker', name: 'Snooker', icon: 'cue', cardio: false },
  { id: 'other', name: 'Other', icon: 'spark', cardio: true },
]

export function kind(id: string): ActivityKind {
  return KINDS.find((k) => k.id === id) ?? { id, name: id, icon: 'spark', cardio: false }
}

/** 2 XP a minute for cardio (max 120), 1 for social games (max 30). */
export function activityXp(kindId: string, minutes: number): number {
  const k = kind(kindId)
  return k.cardio ? Math.min(120, Math.round(minutes * 2)) : Math.min(30, Math.round(minutes))
}
