import { cache } from 'react'
import { getPayload } from 'payload'

import config from '@payload-config'
import type { Artist, Media, Work } from '@/payload-types'

/** Ohne 'server-only', damit auch Skripte (Demo-Export) sie nutzen können. */
export const payloadClient = cache(() => getPayload({ config }))

/** Erstes Bild eines Werks (für Kacheln und Profil). */
export function firstImage(w: Work | number | null | undefined): Media | null {
  if (!w || typeof w === 'number') return null
  for (const wall of w.walls ?? []) {
    if (
      (wall.blockType === 'einzelwerk' || wall.blockType === 'detail') &&
      typeof wall.image === 'object'
    )
      return wall.image
    if (wall.blockType === 'gruppe' && typeof wall.images?.[0] === 'object')
      return wall.images[0] as Media
    if (wall.blockType === 'medien' && typeof wall.poster === 'object' && wall.poster)
      return wall.poster
  }
  return null
}

/** Erstes Werk im Raum einer Künstler*in. */
export function leadWork(a: Artist): Work | null {
  for (const r of a.room ?? [])
    if (r.blockType === 'werk' && typeof r.work === 'object' && r.work) return r.work
  return null
}
