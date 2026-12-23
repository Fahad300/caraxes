// Trend messaging is based on averages, never a day-to-day delta: normal
// water and glycogen swings across the week must not read as fat gain (see
// app/weight.tsx).
export function average(entries: { weight_kg: number }[]): number | null {
  if (entries.length === 0) return null;
  return entries.reduce((sum, e) => sum + e.weight_kg, 0) / entries.length;
}
