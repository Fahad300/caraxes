import { useEffect, useRef, useState } from 'react'
import { getLocal, setLocal } from '../../core/db'
import { Button } from '../../ui/kit'
import { Embers } from '../../ui/Embers'
import { Dragon } from './Dragon'
import { stageFor } from './levels'
import { useRewards } from './useRewards'

/**
 * Full-screen fire burst whenever the level goes up. The last level seen is
 * kept per device, so a sync that brings in XP from another device also
 * celebrates here once.
 */
export function LevelUp() {
  const r = useRewards()
  const [show, setShow] = useState<{ level: number; newStage: boolean } | null>(null)
  const seen = useRef<number | undefined>(undefined)

  useEffect(() => {
    void (async () => {
      if (seen.current === undefined) seen.current = (await getLocal<number>('rewards.seenLevel')) ?? r.level
      if (r.level > seen.current) {
        setShow({ level: r.level, newStage: stageFor(r.level).index > stageFor(seen.current).index })
        navigator.vibrate?.([60, 40, 120])
      }
      seen.current = Math.max(seen.current, r.level)
      await setLocal('rewards.seenLevel', seen.current)
    })()
  }, [r.level])

  if (!show) return null
  const stage = stageFor(show.level)
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 px-6 backdrop-blur-md" role="dialog" aria-label={`Level ${show.level}`}>
      <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
        <div className="h-[70vmin] w-[70vmin] rounded-full bg-[radial-gradient(circle,#ffb347_0%,#ff4a2a_30%,#b0102a_55%,transparent_70%)]" style={{ animation: 'burst 1.4s ease-out both' }} />
      </div>
      <Embers count={28} />
      <div className="animate-pop relative text-center">
        <div className="flex justify-center">
          <Dragon stage={stage.index} progress={0} size={300} />
        </div>
        <p className="mt-2 text-xs font-bold tracking-[0.3em] text-amber uppercase">{show.newStage ? 'Your dragon has grown' : 'Level up'}</p>
        <h2 className="mt-1 font-display text-5xl font-extrabold metal-text">Level {show.level}</h2>
        {show.newStage && <p className="mt-1 font-display text-2xl font-semibold gold-text">{stage.name}</p>}
        <p className="mx-auto mt-2 max-w-xs text-sm text-smoke">{stage.blurb}</p>
        <Button className="mt-6 w-full" onClick={() => setShow(null)}>
          Onward
        </Button>
      </div>
    </div>
  )
}
