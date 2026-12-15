const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Parses a YYYY-MM-DD key as local midnight. */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function weekday(key: string): number {
  const w = parseDay(key).getDay()
  return w === 0 ? 7 : w
}

export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function formatDay(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short' }): string {
  return parseDay(key).toLocaleDateString(undefined, opts)
}
