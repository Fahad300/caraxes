import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'

export function Page({ title, subtitle, action, children }: { title: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-safe pb-32">
      <header className="mb-5 flex items-end justify-between gap-3 pt-3">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] leading-none font-extrabold tracking-wide metal-text">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-smoke">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

export function Card({ title, icon, right, children, className = '', hot = false }: { title?: ReactNode; icon?: IconName; right?: ReactNode; children: ReactNode; className?: string; hot?: boolean }) {
  return (
    <section className={`panel animate-rise rounded-[22px] p-4 ${hot ? 'panel-hot' : ''} ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && (
            <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-[0.08em] text-gold uppercase">
              {icon && <Icon name={icon} size={18} className="text-crimson" />}
              {title}
            </h2>
          )}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'ghost' | 'danger' | 'quiet'
const variants: Record<Variant, string> = {
  primary: 'btn-fire text-white active:scale-[0.97]',
  ghost: 'border border-white/10 bg-white/[0.04] text-bone active:bg-white/10',
  danger: 'border border-crimson/50 text-crimson active:bg-crimson/10',
  quiet: 'text-smoke active:text-bone',
}

export function Button({ variant = 'primary', icon, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: IconName }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold tracking-wide transition duration-150 disabled:opacity-35 ${variants[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

export function IconButton({ icon, label, onClick, className = '' }: { icon: IconName; label: string; onClick?: () => void; className?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`grid h-11 w-11 place-items-center rounded-full text-smoke transition active:scale-90 active:text-bone ${className}`}>
      <Icon name={icon} size={18} />
    </button>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  suffix,
}: {
  label: string
  value: number | ''
  onChange: (v: number | '') => void
  step?: number
  min?: number
  suffix?: string
}) {
  const bump = (d: number) => onChange(Math.max(min, +((Number(value) || 0) + d).toFixed(2)))
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-smoke uppercase">{label}</span>
      <div className="flex items-center rounded-2xl border border-white/8 bg-black/35 shadow-[inset_0_2px_6px_rgb(0_0_0/0.5)]">
        <button type="button" aria-label={`Less ${label}`} className="grid h-12 w-11 place-items-center text-smoke active:text-crimson" onClick={() => bump(-step)}>
          <Icon name="minus" size={16} />
        </button>
        <input
          type="number"
          inputMode="decimal"
          className="w-full min-w-0 bg-transparent text-center text-lg font-bold text-bone tabular-nums outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
        {suffix && <span className="pr-1 text-xs text-smoke">{suffix}</span>}
        <button type="button" aria-label={`More ${label}`} className="grid h-12 w-11 place-items-center text-smoke active:text-crimson" onClick={() => bump(step)}>
          <Icon name="plus" size={16} />
        </button>
      </div>
    </label>
  )
}

export function TextField({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-smoke uppercase">{label}</span>
      <input
        type={type}
        className="h-12 w-full rounded-2xl border border-white/8 bg-black/35 px-4 text-bone shadow-[inset_0_2px_6px_rgb(0_0_0/0.5)] outline-none placeholder:text-smoke/40 focus:border-crimson/70"
        value={value}
        placeholder={placeholder}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function Bar({ value, max, tone = 'ember' }: { value: number; max: number; tone?: 'ember' | 'gold' | 'moss' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const [w, setW] = useState(0)
  useEffect(() => {
    const t = requestAnimationFrame(() => setW(pct))
    return () => cancelAnimationFrame(t)
  }, [pct])
  const color = { ember: 'from-blood via-crimson to-ember', gold: 'from-ember via-amber to-gold', moss: 'from-moss/60 to-moss' }[tone]
  return (
    <div className="h-2 overflow-hidden rounded-full bg-black/50 shadow-[inset_0_1px_2px_rgb(0_0_0/0.6)]" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <div className={`relative h-full rounded-full bg-gradient-to-r ${color} shadow-[0_0_12px_rgb(255_90_54/0.5)] transition-[width] duration-1000 ease-out`} style={{ width: `${w}%` }} />
    </div>
  )
}

/** Animated ring for a single headline measure against a target. */
export function Ring({
  value,
  max,
  size = 120,
  stroke = 10,
  tone = 'ember',
  children,
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  tone?: 'ember' | 'gold' | 'moss'
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(pct))
    return () => cancelAnimationFrame(t)
  }, [pct])
  const colors = { ember: ['#ff8a4c', '#e0243c'], gold: ['#f6d28a', '#f2a33a'], moss: ['#9be8b4', '#5fd08a'] }[tone]
  const gid = `ring-${tone}`
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(0 0 0 / 0.5)" strokeWidth={stroke + 2} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown)}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.22, 1, 0.36, 1)', filter: `drop-shadow(0 0 6px ${colors[1]}88)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/** Counts up to `value` when it changes. */
export function CountUp({ value, duration = 900, decimals = 0 }: { value: number; duration?: number; decimals?: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(0)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      setShown(a + (value - a) * eased)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <span className="tabular-nums">{shown.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}</span>
}

export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: ReactNode; icon?: IconName }) {
  return (
    <div className="panel rounded-2xl px-3 py-3">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-smoke uppercase">
        {icon && <Icon name={icon} size={13} className="text-crimson" />}
        {label}
      </div>
      <div className="mt-1 text-2xl font-extrabold tracking-tight text-bone tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-smoke">{hint}</div>}
    </div>
  )
}

export function Pill({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'hot' | 'good' }) {
  const t = { muted: 'border-white/10 bg-white/5 text-smoke', hot: 'border-crimson/40 bg-crimson/15 text-flame', good: 'border-moss/40 bg-moss/10 text-moss' }[tone]
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase ${t}`}>{children}</span>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-smoke">{children}</p>
}
