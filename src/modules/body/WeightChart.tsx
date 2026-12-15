import { useState } from 'react'
import { formatDay } from '../../core/dates'

interface Point {
  day: string
  kg: number
}

/**
 * Bodyweight over time: one series, so no legend. Thin 2px line, recessive
 * min/max guides, and a tap/hover crosshair with the exact value. The list of
 * weigh-ins below the chart is its table view.
 */
export function WeightChart({ points }: { points: Point[] }) {
  const [active, setActive] = useState<number | null>(null)
  if (points.length < 2) return null
  const W = 340
  const H = 150
  const pad = { l: 34, r: 10, t: 12, b: 22 }
  const kgs = points.map((p) => p.kg)
  const lo = Math.floor(Math.min(...kgs) - 0.5)
  const hi = Math.ceil(Math.max(...kgs) + 0.5)
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r)
  const y = (kg: number) => pad.t + (1 - (kg - lo) / (hi - lo || 1)) * (H - pad.t - pad.b)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.kg).toFixed(1)}`).join('')
  const a = active !== null ? points[active] : null

  const pick = (clientX: number, rect: DOMRect) => {
    const rel = ((clientX - rect.left) / rect.width) * W
    const i = Math.round(((rel - pad.l) / (W - pad.l - pad.r)) * (points.length - 1))
    setActive(Math.max(0, Math.min(points.length - 1, i)))
  }

  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={`Bodyweight from ${points[0].kg} kg to ${points.at(-1)!.kg} kg`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
      >
        {[lo, hi].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.07)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize={10} fill="#a8979a">
              {v}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} fontSize={10} fill="#a8979a">
          {formatDay(points[0].day, { day: 'numeric', month: 'short' })}
        </text>
        <text x={W - pad.r} y={H - 6} fontSize={10} fill="#a8979a" textAnchor="end">
          {formatDay(points.at(-1)!.day, { day: 'numeric', month: 'short' })}
        </text>
        <defs>
          <linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e0243c" stopOpacity={0.35} />
            <stop offset="1" stopColor="#e0243c" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={`${path}L${x(points.length - 1)},${H - pad.b}L${x(0)},${H - pad.b}Z`} fill="url(#wfill)" />
        <path d={path} fill="none" stroke="#ff5a36" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px rgb(255 90 54 / 0.6))' }} />
        <circle cx={x(points.length - 1)} cy={y(points.at(-1)!.kg)} r={4} fill="#ff5a36" stroke="#141012" strokeWidth={2} />
        {a && (
          <g>
            <line x1={x(active!)} x2={x(active!)} y1={pad.t} y2={H - pad.b} stroke="#a8979a" strokeWidth={1} strokeDasharray="2 3" />
            <circle cx={x(active!)} cy={y(a.kg)} r={4.5} fill="#ff5a36" stroke="#141012" strokeWidth={2} />
          </g>
        )}
      </svg>
      {a && (
        <figcaption
          className="panel pointer-events-none absolute top-0 -translate-x-1/2 rounded-full px-2.5 py-1 text-xs whitespace-nowrap"
          style={{ left: `${Math.min(85, Math.max(15, (x(active!) / W) * 100))}%` }}
        >
          <b className="text-bone">{a.kg} kg</b> <span className="text-smoke">· {formatDay(a.day, { day: 'numeric', month: 'short' })}</span>
        </figcaption>
      )}
    </figure>
  )
}
