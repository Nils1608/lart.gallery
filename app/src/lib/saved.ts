/** Merkliste: bleibt nur auf dem Gerät (localStorage), ohne Konto, ohne Tracking. */
export const SAVED_EVENT = 'lart-saved'
const KEY = 'lart-saved'

export function readSaved(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []
  } catch {
    return []
  }
}

export function toggleSaved(id: number): boolean {
  const cur = readSaved()
  const on = !cur.includes(id)
  const next = on ? [...cur, id] : cur.filter((x) => x !== id)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {}
  window.dispatchEvent(new Event(SAVED_EVENT))
  return on
}

/** Entfernt mehrere Nummern auf einmal (z. B. Werke, die nicht mehr sichtbar sind). */
export function removeSaved(ids: number[]) {
  const next = readSaved().filter((x) => !ids.includes(x))
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {}
  window.dispatchEvent(new Event(SAVED_EVENT))
}
