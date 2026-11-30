/**
 * Eingaben für ein neues Werk im Künstlerbereich (Schritt 1: Titel, Jahr, Bildbeschreibung, Bild).
 * Die Prüfung läuft auf dem Server und im Formular gleich; die Regeln stehen hier einmal.
 */

export const TITLE_MAX = 200
export const ALT_MAX = 1000
const YEAR_MIN = 1900
const YEAR_MAX = new Date().getFullYear() + 1

export type WorkInput = { title: string; year: number; altText: string }
export type WorkInputError = 'title' | 'year' | 'altText'

export function validateWorkInput(v: {
  title?: unknown
  year?: unknown
  altText?: unknown
}): { ok: true; value: WorkInput } | { ok: false; error: WorkInputError } {
  const title = typeof v.title === 'string' ? v.title.trim() : ''
  if (!title || title.length > TITLE_MAX) return { ok: false, error: 'title' }
  const year =
    typeof v.year === 'number' ? v.year : typeof v.year === 'string' ? Number(v.year) : NaN
  if (!Number.isInteger(year) || year < YEAR_MIN || year > YEAR_MAX)
    return { ok: false, error: 'year' }
  const altText = typeof v.altText === 'string' ? v.altText.trim() : ''
  // Jedes Werk braucht eine Bildbeschreibung (WCAG, Konzept)
  if (!altText || altText.length > ALT_MAX) return { ok: false, error: 'altText' }
  return { ok: true, value: { title, year, altText } }
}

/** Die Wand für ein einzelnes Bild (Einzelwerk). */
export const singleWall = (mediaId: number) => [
  { blockType: 'einzelwerk' as const, image: mediaId },
]
