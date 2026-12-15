import type { IconName } from '../ui/icons'
import type { ComponentType } from 'react'
import type { AppEvent } from './events'
import type { LogView } from './useLog'

/** One XP award, with the reason shown in the Lair's history. */
export interface Grant {
  id: string
  day: string
  xp: number
  reason: string
}

export interface Achievement {
  id: string
  name: string
  description: string
  icon: IconName
  /** Day it was earned, or undefined if not yet earned. */
  earned(log: LogView): string | undefined
}

/** What a feature module contributes to the reward system. */
export interface RewardSource {
  grants(log: LogView): Grant[]
  achievements?: Achievement[]
  streaks?: { id: string; name: string; compute(log: LogView, today: string): number }[]
}

/** One entry on the Today timeline. */
export interface TimelineItem {
  id: string
  /** ISO time the thing happened or started. */
  at: string
  icon: IconName
  title: string
  detail?: string
}

/**
 * A feature module. Adding a feature means writing one of these and listing
 * it in modules/registry.ts. The core never imports a module directly.
 */
export interface AppModule {
  id: string
  title: string
  /** Bottom-nav icon. Omit to keep the module off the nav bar. */
  icon?: IconName
  path: string
  Page: ComponentType
  /** Optional card for the Today screen. */
  TodayCard?: ComponentType
  rewards?: RewardSource
  /** What this module contributes to a day's timeline. */
  timeline?(log: LogView, day: string): TimelineItem[]
}

export type { AppEvent }
