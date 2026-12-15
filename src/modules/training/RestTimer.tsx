import { useEffect, useState } from 'react'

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
    <div className="fixed inset-x-0 bottom-20 z-40 mx-auto flex max-w-xl justify-center px-4">
      <button
        type="button"
        onClick={onDone}
        className={`animate-rise flex w-full items-center justify-between rounded-2xl border px-4 py-3 shadow-xl ${
          left === 0 ? 'border-moss bg-moss/20 text-moss' : 'border-ember/50 bg-cinder text-bone'
        }`}
      >
        <span className="text-sm text-smoke">{left === 0 ? 'Rest done. Next set.' : 'Resting'}</span>
        <span className="font-display text-2xl font-semibold tabular-nums">
          {m}:{s}
        </span>
        <span className="text-xs text-smoke">tap to hide</span>
      </button>
    </div>
  )
}

export function restSeconds(rest: string | undefined, phase: string): number {
  if (rest?.includes('2–3')) return 150
  if (rest?.includes('2')) return 120
  return phase === 'Compound' ? 120 : 75
}
