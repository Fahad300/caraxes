import { useEffect, useState } from 'react'
import { Icon } from '../../ui/icons'
import { Ring } from '../../ui/kit'

/** Counts down from `seconds`; restarts whenever `startedAt` changes. */
export function RestTimer({ startedAt, seconds, onDone }: { startedAt: number; seconds: number; onDone: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [startedAt])
  const left = Math.max(0, Math.ceil(seconds - (now - startedAt) / 1000))
  useEffect(() => {
    if (left === 0) {
      navigator.vibrate?.(200)
      const t = setTimeout(onDone, 1500)
      return () => clearTimeout(t)
    }
  }, [left, onDone])
  const m = Math.floor(left / 60)
  const s = String(left % 60).padStart(2, '0')
  return (
    <div className="fixed inset-x-0 bottom-24 z-40 mx-auto flex max-w-xl justify-center px-4">
      <button
        type="button"
        onClick={onDone}
        className={`panel animate-pop flex w-full items-center gap-4 rounded-[22px] px-4 py-3 ${left === 0 ? 'border-moss/50' : 'panel-hot'}`}
      >
        <Ring value={seconds - left} max={seconds} size={54} stroke={5} tone={left === 0 ? 'moss' : 'ember'}>
          <Icon name={left === 0 ? 'check' : 'timer'} size={20} className={left === 0 ? 'text-moss' : 'text-flame'} />
        </Ring>
        <span className="flex-1 text-left">
          <span className="block text-[10px] font-bold tracking-[0.14em] text-smoke uppercase">{left === 0 ? 'Rest done' : 'Resting'}</span>
          <span className="block text-sm text-bone">{left === 0 ? 'Next set. Go.' : 'Tap to hide'}</span>
        </span>
        <span className="text-4xl font-extrabold tabular-nums">
          {m}:{s}
        </span>
      </button>
    </div>
  )
}

export function restSeconds(rest: string | undefined, phase: string): number {
  if (rest?.includes('2–3')) return 150
  if (rest?.includes('2')) return 120
  return phase === 'Compound' ? 120 : 75
}
