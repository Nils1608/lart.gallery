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

export const AVAILABILITY = ['verfuegbar', 'verkauft', 'unverkaeuflich'] as const
export type Availability = (typeof AVAILABILITY)[number]
export type WorkStatusError = 'price' | 'availability'

/**
 * Preis und Status (Konzept: Künstler*in pflegt Preise und Status selbst). Ganze Euro, mindestens 0.
 * Bei „Preis auf Anfrage" wird der Betrag nicht geprüft und nicht gespeichert.
 */
export function validateWorkStatus(v: {
  priceOnRequest?: unknown
  price?: unknown
  availability?: unknown
}):
  | {
      ok: true
      value: { priceOnRequest: boolean; price: number | null; availability: Availability }
    }
  | { ok: false; error: WorkStatusError } {
  if (
    typeof v.availability !== 'string' ||
    !(AVAILABILITY as readonly string[]).includes(v.availability)
  )
    return { ok: false, error: 'availability' }
  const priceOnRequest = v.priceOnRequest === true
  if (priceOnRequest)
    return {
      ok: true,
      value: { priceOnRequest, price: null, availability: v.availability as Availability },
    }
  const raw = typeof v.price === 'string' ? v.price.trim() : v.price
  const price =
    typeof raw === 'number' ? raw : typeof raw === 'string' && raw !== '' ? Number(raw) : NaN
  if (!Number.isInteger(price) || price < 0 || price > 10_000_000)
    return { ok: false, error: 'price' }
  return {
    ok: true,
    value: { priceOnRequest, price, availability: v.availability as Availability },
  }
}

/**
 * Englische Bildbeschreibung (optional). Leer heißt: nichts ändern. Höchstens ALT_MAX Zeichen.
 */
export function validateAltEn(
  v: unknown,
): { ok: true; value: string | null } | { ok: false; error: 'altTextEn' } {
  if (v === undefined || v === null) return { ok: true, value: null }
  if (typeof v !== 'string') return { ok: false, error: 'altTextEn' }
  const t = v.trim()
  if (t.length > ALT_MAX) return { ok: false, error: 'altTextEn' }
  return { ok: true, value: t || null }
}

export const WALL_KINDS = ['einzelwerk', 'gruppe', 'detail', 'text', 'medien'] as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type WallKind = (typeof WALL_KINDS)[number]
export const WALLS_MAX = 50
export const WALL_TEXT_MAX = 2000
export type WallInput = {
  id?: string
  kind: WallKind
  mediaId?: number
  mediaIds?: number[]
  text?: string
  mediaKind?: 'video' | 'audio'
  bunnyVideoId?: string
}
export type WallsError = 'walls' | 'text' | 'images'

/**
 * Wände eines Werks prüfen (Form und Server gleich): 1 bis 50 Wände; Einzelwerk und Detail mit
 * einem Bild; Gruppe mit mindestens zwei Bildern; Text 1 bis 2000 Zeichen.
 */
export function validateWalls(
  input: unknown,
): { ok: true; value: WallInput[] } | { ok: false; error: WallsError } {
  if (!Array.isArray(input) || input.length < 1 || input.length > WALLS_MAX)
    return { ok: false, error: 'walls' }
  const out: WallInput[] = []
  for (const raw of input as Record<string, unknown>[]) {
    const kind = raw?.kind
    if (typeof kind !== 'string' || !(WALL_KINDS as readonly string[]).includes(kind))
      return { ok: false, error: 'walls' }
    const id = typeof raw.id === 'string' && raw.id ? raw.id : undefined
    if (kind === 'medien') {
      // Neue Video- oder Ton-Wände entstehen nur über den Upload; hier zählt, ob die ID bekannt ist (Server prüft das)
      const bunnyVideoId = typeof raw.bunnyVideoId === 'string' ? raw.bunnyVideoId : ''
      const mediaKind = raw.mediaKind
      if (!UUID.test(bunnyVideoId) || (mediaKind !== 'video' && mediaKind !== 'audio'))
        return { ok: false, error: 'walls' }
      out.push({ id, kind, mediaKind, bunnyVideoId })
      continue
    }
    if (kind === 'text') {
      const text = typeof raw.text === 'string' ? raw.text.trim() : ''
      if (!text || text.length > WALL_TEXT_MAX) return { ok: false, error: 'text' }
      out.push({ id, kind, text })
    } else if (kind === 'gruppe') {
      const ids = Array.isArray(raw.mediaIds) ? raw.mediaIds : []
      if (ids.length < 2 || !ids.every((x) => Number.isInteger(x) && (x as number) > 0))
        return { ok: false, error: 'images' }
      out.push({ id, kind, mediaIds: ids as number[] })
    } else {
      const mid = raw.mediaId
      if (!Number.isInteger(mid) || (mid as number) < 1) return { ok: false, error: 'images' }
      out.push({ id, kind: kind as 'einzelwerk' | 'detail', mediaId: mid as number })
    }
  }
  return { ok: true, value: out }
}
