import { useState } from 'react'
import { dayKey } from '../../core/dates'
import { useLog } from '../../core/useLog'
import { MUSCLE_NAMES, weeklyMuscleSets, type Muscle } from './muscles'

/**
 * Front and back figure lit by working sets per muscle over the last 7 days.
 * One hue, dark to bright, so more work reads as more fire. The list below
 * the figure is its table view.
 */
const STEPS = [
  { min: 0, fill: '#2a1d21', label: '0' },
  { min: 1, fill: '#5c1220', label: '1–3' },
  { min: 4, fill: '#9e0f26', label: '4–7' },
  { min: 8, fill: '#e0243c', label: '8–11' },
  { min: 12, fill: '#ff6a3d', label: '12+' },
]
const fillFor = (n: number) => [...STEPS].reverse().find((s) => n >= s.min)!.fill

type Shape = { m: Muscle; d: string }

// Front view, 120 × 250, centre x = 60.
const FRONT: Shape[] = [
  { m: 'front-delts', d: 'M30 50 C24 52 22 60 24 68 L34 64 C36 58 36 52 30 50 Z M90 50 C96 52 98 60 96 68 L86 64 C84 58 84 52 90 50 Z' },
  { m: 'side-delts', d: 'M24 54 C18 58 18 66 20 72 L24 68 Z M96 54 C102 58 102 66 100 72 L96 68 Z' },
  { m: 'chest', d: 'M58 52 L38 52 C34 56 34 66 38 74 C46 78 54 78 58 74 Z M62 52 L82 52 C86 56 86 66 82 74 C74 78 66 78 62 74 Z' },
  { m: 'biceps', d: 'M22 74 C18 82 18 92 22 100 L30 98 C32 90 32 80 30 72 Z M98 74 C102 82 102 92 98 100 L90 98 C88 90 88 80 90 72 Z' },
  { m: 'abs', d: 'M52 80 h7 v9 h-7 Z M61 80 h7 v9 h-7 Z M52 91 h7 v9 h-7 Z M61 91 h7 v9 h-7 Z M53 102 h6 v10 h-6 Z M61 102 h6 v10 h-6 Z M54 114 h5 v8 h-5 Z M61 114 h5 v8 h-5 Z' },
  { m: 'obliques', d: 'M40 80 L50 82 L50 118 L42 110 Z M80 80 L70 82 L70 118 L78 110 Z' },
  { m: 'quads', d: 'M44 128 C38 142 38 162 44 178 L54 178 C56 162 56 142 54 128 Z M76 128 C82 142 82 162 76 178 L66 178 C64 162 64 142 66 128 Z' },
  { m: 'adductors', d: 'M55 130 L59 132 L58 160 L55 156 Z M65 130 L61 132 L62 160 L65 156 Z' },
  { m: 'calves', d: 'M44 192 C40 202 41 218 45 228 L50 228 C52 216 52 202 50 192 Z M76 192 C80 202 79 218 75 228 L70 228 C68 216 68 202 70 192 Z' },
]

// Back view, same frame.
const BACK: Shape[] = [
  { m: 'upper-back', d: 'M60 40 L80 54 L70 66 L60 84 L50 66 L40 54 Z' },
  { m: 'rear-delts', d: 'M30 50 C22 54 20 62 22 70 L34 62 C36 56 34 52 30 50 Z M90 50 C98 54 100 62 98 70 L86 62 C84 56 86 52 90 50 Z' },
  { m: 'lats', d: 'M40 60 L52 70 L56 104 L44 98 C38 86 38 72 40 60 Z M80 60 L68 70 L64 104 L76 98 C82 86 82 72 80 60 Z' },
  { m: 'triceps', d: 'M22 74 C18 82 18 92 22 100 L30 98 C32 90 32 80 30 72 Z M98 74 C102 82 102 92 98 100 L90 98 C88 90 88 80 90 72 Z' },
  { m: 'lower-back', d: 'M54 96 h12 v20 h-12 Z' },
  { m: 'glute-med', d: 'M40 112 C38 118 40 124 44 126 L46 116 Z M80 112 C82 118 80 124 76 126 L74 116 Z' },
  { m: 'glutes', d: 'M46 116 C40 122 40 136 48 142 C54 144 58 140 59 134 L59 118 Z M74 116 C80 122 80 136 72 142 C66 144 62 140 61 134 L61 118 Z' },
  { m: 'hamstrings', d: 'M44 146 C40 158 41 172 45 182 L54 182 C56 170 56 156 54 146 Z M76 146 C80 158 79 172 75 182 L66 182 C64 170 64 156 66 146 Z' },
  { m: 'calves', d: 'M43 192 C38 202 40 216 46 226 L51 226 C53 214 53 202 50 192 Z M77 192 C82 202 80 216 74 226 L69 226 C67 214 67 202 70 192 Z' },
]

const SILHOUETTE =
  'M60 8 C68 8 73 14 73 22 C73 30 68 36 64 38 L64 42 C74 44 84 46 92 48 C100 50 104 58 104 70 C106 84 104 98 100 110 L98 124 L92 124 L92 106 C88 100 86 94 84 88 L82 120 C84 136 84 160 80 186 L80 232 L70 238 L66 232 L64 186 L61 140 L59 140 L56 186 L54 232 L50 238 L40 232 L40 186 C36 160 36 136 38 120 L36 88 C34 94 32 100 28 106 L28 124 L22 124 L20 110 C16 98 14 84 16 70 C16 58 20 50 28 48 C36 46 46 44 56 42 L56 38 C52 36 47 30 47 22 C47 14 52 8 60 8 Z'

export function MuscleMap() {
  const log = useLog()
  const sets = weeklyMuscleSets(log, dayKey())
  const [active, setActive] = useState<Muscle | null>(null)

  const figure = (shapes: Shape[], label: string) => (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 120 245" className="h-60 w-auto" role="img" aria-label={`${label} muscles trained this week`}>
        <path d={SILHOUETTE} fill="#140e10" stroke="#3a2a2f" strokeWidth={1} />
        {shapes.map((s, i) => {
          const n = sets.get(s.m) ?? 0
          const on = active === s.m
          return (
            <path
              key={i}
              d={s.d}
              fill={fillFor(n)}
              stroke={on ? '#f4ece4' : '#0a0607'}
              strokeWidth={on ? 1.5 : 1}
              style={{ filter: n >= 12 ? 'drop-shadow(0 0 4px #ff6a3d)' : undefined, transition: 'fill 0.6s' }}
              onPointerDown={() => setActive(s.m)}
              className="cursor-pointer"
            />
          )
        })}
      </svg>
      <figcaption className="mt-1 text-[10px] font-semibold tracking-[0.14em] text-smoke uppercase">{label}</figcaption>
    </figure>
  )

  const rows = (Object.keys(MUSCLE_NAMES) as Muscle[]).map((m) => ({ m, n: sets.get(m) ?? 0 })).sort((a, b) => b.n - a.n)

  return (
    <div>
      <div className="relative flex justify-center gap-2">
        {figure(FRONT, 'Front')}
        {figure(BACK, 'Back')}
        {active && (
          <div className="panel absolute top-0 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs whitespace-nowrap">
            <b className="text-bone">{MUSCLE_NAMES[active]}</b> <span className="text-smoke">· {sets.get(active) ?? 0} sets this week</span>
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-smoke">
        <span>Sets</span>
        {STEPS.map((s) => (
          <span key={s.label} className="flex items-center gap-1">
            <span className="h-2.5 w-4 rounded-sm" style={{ background: s.fill }} />
            {s.label}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-2 text-smoke">Sets per muscle</summary>
        <ul className="grid grid-cols-2 gap-x-4">
          {rows.map((r) => (
            <li key={r.m} className="flex justify-between border-b border-white/5 py-1.5">
              <span className={r.n ? 'text-bone' : 'text-smoke'}>{MUSCLE_NAMES[r.m]}</span>
              <span className="tabular-nums text-smoke">{r.n}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
