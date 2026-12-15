import { useMemo } from 'react'

/** Drifting embers. Pure CSS; respects reduced motion through the global rule. */
export function Embers({ count = 14, className = '' }: { count?: number; className?: string }) {
  const embers = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${(i * 0.73) % 6}s`,
        duration: `${4 + ((i * 1.3) % 4)}s`,
        dx: `${((i % 5) - 2) * 14}px`,
        size: 2 + (i % 3),
      })),
    [count],
  )
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {embers.map((e, i) => (
        <span
          key={i}
          className="ember"
          style={{ left: e.left, animationDelay: e.delay, animationDuration: e.duration, width: e.size, height: e.size, ['--dx' as string]: e.dx }}
        />
      ))}
    </div>
  )
}
