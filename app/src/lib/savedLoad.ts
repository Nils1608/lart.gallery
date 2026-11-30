import type { SavedItem } from '@/components/pages/SavedGrid'

/* eslint-disable @typescript-eslint/no-explicit-any */

export type SavedResult = {
  items: SavedItem[]
  /** Gemerkte Nummern, zu denen es gerade kein sichtbares Werk gibt (verborgen, entfernt) */
  missing: number[]
}

/**
 * Holt die gemerkten Werke. Wirft bei Netz- oder Serverfehlern (die Seite zeigt dann
 * „nicht geladen", statt leer zu bleiben). Nummern ohne sichtbares Werk werden gemeldet,
 * aber nie stillschweigend gelöscht: ein verborgenes Werk kann wiederkommen.
 */
export async function fetchSaved(
  ids: number[],
  locale: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SavedResult> {
  if (!ids.length) return { items: [], missing: [] }
  const qs = ids.map((id, i) => `where[id][in][${i}]=${id}`).join('&')
  const res = await fetchImpl(`/api/works?${qs}&depth=2&limit=100&locale=${locale}`, {
    credentials: 'include',
  })
  if (!res.ok) throw new Error(`works ${res.status}`)
  const json = await res.json()
  if (!Array.isArray(json?.docs)) throw new Error('works: keine Liste')
  const byId = new Map<number, SavedItem>()
  for (const w of json.docs as Record<string, any>[]) {
    const wall = (w.walls ?? []).find((x: any) => x.image || x.images || x.poster)
    const m = wall?.image ?? wall?.images?.[0] ?? wall?.poster
    byId.set(w.id, {
      id: w.id,
      title: w.title,
      year: w.year,
      slug: w.slug,
      artist: { name: w.artist?.name, slug: w.artist?.slug },
      thumb: m?.sizes?.w480?.url ?? m?.url,
      alt: w.altText,
      availability: w.availability,
    })
  }
  // Reihenfolge wie gemerkt
  const items = ids.map((id) => byId.get(id)).filter((x): x is SavedItem => !!x)
  return { items, missing: ids.filter((id) => !byId.has(id)) }
}
