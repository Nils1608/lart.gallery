/**
 * Merkliste. Ohne Konto bleibt sie nur auf dem Gerät (localStorage), ohne Tracking.
 * Angemeldete Nutzer*innen behalten sie im Konto: die Liste auf dem Gerät ist dann ein
 * Zwischenspeicher, Änderungen gehen an den Server (siehe savedSync.ts).
 */
export const SAVED_EVENT = 'lart-saved'
const KEY = 'lart-saved'

type Listener = (change: { add?: number[]; remove?: number[] }) => void
let listener: Listener | null = null

/** Wird vom Abgleich gesetzt, solange jemand angemeldet ist. */
export function onSavedChange(fn: Listener | null) {
  listener = fn
}

export function readSaved(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []
  } catch {
    return []
  }
}

/** Überschreibt die Liste auf dem Gerät (z. B. mit der Liste aus dem Konto). */
export function writeSaved(ids: number[], notify = true) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {}
  if (notify) window.dispatchEvent(new Event(SAVED_EVENT))
}

export function toggleSaved(id: number): boolean {
  const cur = readSaved()
  const on = !cur.includes(id)
  writeSaved(on ? [...cur, id] : cur.filter((x) => x !== id))
  listener?.(on ? { add: [id] } : { remove: [id] })
  return on
}

/** Entfernt mehrere Nummern auf einmal (z. B. Werke, die nicht mehr sichtbar sind). */
export function removeSaved(ids: number[]) {
  writeSaved(readSaved().filter((x) => !ids.includes(x)))
  if (ids.length) listener?.({ remove: ids })
}
