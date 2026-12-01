import type { RoomData, RoomWork, Wall } from '@/components/room/types'
import type { Artist, Document, Work } from '@/payload-types'

import type { Locale } from './i18n'
import { bunnyEmbedUrl } from './bunnyStream'
import { labelParts } from './labels'
import { toImg } from './media'

function workData(w: Work): RoomWork {
  return {
    id: w.id,
    slug: w.slug ?? String(w.id),
    title: w.title,
    year: w.year,
    rest: labelParts(w).rest,
    material: w.material,
    dimensions: w.dimensions,
    duration: w.duration,
    edition: w.edition,
    availability: w.availability,
    priceOnRequest: !!w.priceOnRequest,
    price: w.priceOnRequest || w.availability !== 'verfuegbar' ? null : (w.price ?? null),
    text: w.text,
    curatorNotes: w.installation ? w.curatorNotes : null,
    installation: !!w.installation,
  }
}

/**
 * Baut aus dem Raum einer Künstler*in die Folge der Wände für den Raum im Browser.
 * Rein (ohne Server-Zugriffe), damit auch die Demo-Datei sie nutzen kann.
 */
export function roomCore(
  locale: Locale,
  a: Artist,
  opts: { startWorkSlug?: string; signedIn: RoomData['signedIn']; minWallScale: number },
): RoomData | null {
  const startWorkSlug = opts.startWorkSlug
  const walls: Wall[] = []
  const works: Record<number, RoomWork> = {}
  let hasSound = false
  let startIndex = 0
  for (const entry of a.room ?? []) {
    if (entry.blockType === 'texttafel') {
      walls.push({
        kind: 'text',
        text: entry.text,
        cite: entry.kind === 'zitat' ? entry.attribution : null,
      })
      continue
    }
    const w = entry.work
    if (!w || typeof w !== 'object' || w.hidden || w._status !== 'published') continue
    works[w.id] = workData(w)
    if (startWorkSlug && w.slug === startWorkSlug) startIndex = walls.length
    for (const wall of w.walls ?? []) {
      if (
        (wall.blockType === 'einzelwerk' || wall.blockType === 'detail') &&
        typeof wall.image === 'object'
      ) {
        const img = toImg(wall.image, wall.blockType === 'einzelwerk' ? w.altText : wall.image.alt)
        if (img) walls.push({ kind: 'image', work: w.id, img, detail: wall.blockType === 'detail' })
      } else if (wall.blockType === 'gruppe') {
        const imgs = (wall.images ?? [])
          .map((m) => (typeof m === 'object' ? toImg(m) : null))
          .filter((x) => !!x)
        if (imgs.length) walls.push({ kind: 'group', work: w.id, imgs })
      } else if (wall.blockType === 'text') {
        walls.push({ kind: 'text', work: w.id, text: wall.text })
      } else if (wall.blockType === 'medien') {
        if (wall.kind === 'audio' || wall.withSound !== false) hasSound = true
        const file = wall.file as Document | number | null | undefined
        walls.push({
          kind: 'media',
          work: w.id,
          title: w.title,
          media: wall.kind,
          embedUrl: wall.bunnyVideoId
            ? bunnyEmbedUrl(wall.bunnyVideoId, {
                BUNNY_STREAM_LIBRARY_ID: process.env.NEXT_PUBLIC_BUNNY_STREAM_LIBRARY_ID,
              })
            : null,
          src: typeof file === 'object' && file ? file.url : null,
          poster: typeof wall.poster === 'object' ? toImg(wall.poster) : null,
          durationSeconds: wall.durationSeconds,
        })
      }
    }
  }
  if (!walls.length) return null
  return {
    locale,
    artist: { name: a.name, slug: a.slug ?? '' },
    title: a.threshold?.title || a.name,
    sentence: a.threshold?.sentence,
    hasSound,
    walls,
    works,
    minWallScale: opts.minWallScale,
    signedIn: opts.signedIn,
    startIndex,
    showThreshold: !startWorkSlug,
  }
}
