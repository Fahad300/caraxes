import { useMemo } from 'react'
import { dayKey } from '../../core/dates'
import { useRewardSources } from '../../core/modules'
import { useLog } from '../../core/useLog'
import { computeRewards } from './engine'

export function useRewards() {
  const log = useLog()
  const sources = useRewardSources()
  return useMemo(() => computeRewards(log, sources, dayKey()), [log, sources])
}
