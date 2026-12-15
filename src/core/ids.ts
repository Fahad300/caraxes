/** Time-sortable id: base36 millis + random suffix. Sorting ids sorts by time. */
export function newId(at: Date = new Date()): string {
  const time = at.getTime().toString(36).padStart(9, '0')
  const rand = crypto.getRandomValues(new Uint32Array(2))
  return `${time}-${rand[0].toString(36)}${rand[1].toString(36)}`
}
