import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function Page({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-safe pb-28">
      <header className="mb-4 flex items-end justify-between gap-3 pt-2">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-wide text-bone">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-smoke">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

export function Card({ title, right, children, className = '' }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ash bg-coal/90 p-4 shadow-lg shadow-black/30 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-display text-lg font-semibold text-gold">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'ghost' | 'danger' | 'quiet'
const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-b from-ember to-blood text-white shadow-md shadow-blood/30 active:brightness-90',
  ghost: 'border border-ash bg-cinder text-bone active:bg-ash',
  danger: 'border border-blood/60 text-blood active:bg-blood/10',
  quiet: 'text-smoke active:text-bone',
}

export function Button({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition disabled:opacity-40 ${variants[variant]} ${className}`}
      {...rest}
    />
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
      <span className="mb-1 block text-xs uppercase tracking-wider text-smoke">{label}</span>
      <div className="flex items-center rounded-xl border border-ash bg-cinder">
        <button type="button" aria-label={`Less ${label}`} className="h-11 w-11 text-xl text-smoke active:text-bone" onClick={() => bump(-step)}>
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          className="w-full min-w-0 bg-transparent text-center font-semibold text-bone outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
        {suffix && <span className="pr-1 text-xs text-smoke">{suffix}</span>}
        <button type="button" aria-label={`More ${label}`} className="h-11 w-11 text-xl text-smoke active:text-bone" onClick={() => bump(step)}>
          +
        </button>
      </div>
    </label>
  )
}

export function TextField({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wider text-smoke">{label}</span>
      <input
        type={type}
        className="h-11 w-full rounded-xl border border-ash bg-cinder px-3 text-bone outline-none placeholder:text-smoke/50 focus:border-ember"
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
  const color = { ember: 'from-blood to-ember', gold: 'from-ember to-gold', moss: 'from-moss/70 to-moss' }[tone]
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-ash/70" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <div className={`h-full rounded-full bg-gradient-to-r ${color} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl bg-cinder px-3 py-2">
      <div className="text-[11px] uppercase tracking-wider text-smoke">{label}</div>
      <div className="font-display text-xl font-semibold text-bone">{value}</div>
      {hint && <div className="text-xs text-smoke">{hint}</div>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-smoke">{children}</p>
}
