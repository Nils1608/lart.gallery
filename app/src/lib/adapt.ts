/**
 * Payload-Dokumente → schlanke Seitendaten (viewData.ts).
 * Ohne 'server-only', damit auch der Demo-Export dieselben Funktionen nutzt.
 */
import type { Artist, Event, Exhibition, Home, Media, Series, Work } from '@/payload-types'

import { firstImage, leadWork } from './data.shared'
import { labelParts } from './labels'
import { type Img, toImg } from './media'
import type { ArtistIn, EventIn, ExhibitionIn, HomeIn, RoomInfo, SiteIn, WorkIn } from './viewData'

/** Wie aus einem Bild die Bilddaten werden. Die Demo setzt hier eingebettete Dateien ein. */
export type ImgFn = (m: Media | number | null | undefined, alt?: string | null) => Img | null
export const defaultImg: ImgFn = toImg

const idOf = (x: unknown): number | null =>
  typeof x === 'number' ? x : x && typeof x === 'object' ? ((x as { id: number }).id ?? null) : null

export function workIn(w: Work, img: ImgFn = defaultImg): WorkIn {
  return {
    id: w.id,
    slug: w.slug ?? '',
    title: w.title,
    year: w.year ?? undefined,
    img: img(firstImage(w), w.altText),
    rest: labelParts(w).rest,
    availability: w.availability,
    series: idOf(w.series),
  }
}

/**
 * Wände, Video, Ton, Gruppe, Installation eines Raums. Zählt wie roomCore
 * (verborgene und unveröffentlichte Werke zählen nicht).
 */
export function roomInfo(a: Artist): RoomInfo | undefined {
  if (!a.room?.length) return undefined
  const info: RoomInfo = { walls: 0, video: false, sound: false, group: false, installation: false }
  for (const entry of a.room) {
    if (entry.blockType === 'texttafel') {
      info.walls++
      continue
    }
    const w = entry.work
    if (!w || typeof w !== 'object' || w.hidden || w._status !== 'published') continue
    if (w.installation) info.installation = true
    for (const wall of w.walls ?? []) {
      if (wall.blockType === 'einzelwerk' || wall.blockType === 'detail') {
        if (typeof wall.image === 'object') info.walls++
      } else if (wall.blockType === 'gruppe') {
        if ((wall.images ?? []).some((m) => typeof m === 'object')) {
          info.walls++
          info.group = true
        }
      } else if (wall.blockType === 'text') {
        info.walls++
      } else if (wall.blockType === 'medien') {
        info.walls++
        if (wall.kind === 'video') info.video = true
        if (wall.kind === 'audio' || wall.withSound !== false) info.sound = true
      }
    }
  }
  return info.walls ? info : undefined
}

type ArtistCtx = { works?: Work[]; series?: Series[] }

export function artistIn(a: Artist, ctx: ArtistCtx = {}, img: ImgFn = defaultImg): ArtistIn {
  const lead = leadWork(a)
  return {
    slug: a.slug ?? '',
    name: a.name,
    location: a.location ?? undefined,
    isNew: !!a.isNew,
    listedAsWoman: !!a.listedAsWoman,
    quote: a.quote ?? undefined,
    shortText: a.shortText ?? undefined,
    longText: a.longText ?? undefined,
    bio: a.bio ?? undefined,
    awards: a.awards ?? undefined,
    cvUrl: typeof a.cv === 'object' && a.cv?.url ? a.cv.url : undefined,
    thresholdTitle: a.threshold?.title ?? undefined,
    room: roomInfo(a),
    lead: lead ? workIn(lead, img) : null,
    works: (ctx.works ?? []).map((w) => workIn(w, img)),
    series: (ctx.series ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      year: s.year ?? undefined,
      intro: s.intro ?? undefined,
    })),
  }
}

export function eventIn(e: Event): EventIn {
  const a = typeof e.artist === 'object' ? e.artist : null
  return {
    id: e.id,
    title: e.title,
    kind: e.kind,
    place: e.place,
    link: e.link ?? undefined,
    start: e.start,
    end: e.end ?? undefined,
    artist: a?.slug ?? null,
    artistName: a?.name ?? null,
  }
}

export function exhibitionIn(x: Exhibition): ExhibitionIn {
  return {
    id: x.id,
    title: x.title,
    opening: x.opening,
    end: x.end ?? undefined,
    artist: typeof x.artist === 'object' ? (x.artist.slug ?? '') : '',
  }
}

const slugOf = (a: unknown) => (a && typeof a === 'object' ? ((a as Artist).slug ?? null) : null)

export function homeIn(h: Home): HomeIn {
  return {
    spotlight: slugOf(h.spotlight),
    focus: (h.focus ?? []).map(slugOf).filter((s): s is string => !!s),
    newArtists: (h.newArtists ?? []).map(slugOf).filter((s): s is string => !!s),
    about: h.about ?? undefined,
    buildingNote: h.buildingNote ?? undefined,
  }
}

/** Die Künstler*innen, die in Startseite und Ausstellungen vorkommen (nur Listenangaben, ohne Werke). */
export function referencedArtists(
  h: Home | null,
  exs: Exhibition[],
  img: ImgFn = defaultImg,
): ArtistIn[] {
  const seen = new Map<string, ArtistIn>()
  const add = (a: unknown) => {
    if (a && typeof a === 'object' && (a as Artist).slug && !seen.has((a as Artist).slug!))
      seen.set((a as Artist).slug!, artistIn(a as Artist, {}, img))
  }
  add(h?.spotlight)
  for (const a of h?.focus ?? []) add(a)
  for (const a of h?.newArtists ?? []) add(a)
  for (const x of exs) add(x.artist)
  return [...seen.values()]
}

export function siteIn(
  h: Home | null,
  exs: Exhibition[],
  evs: Event[],
  img: ImgFn = defaultImg,
): SiteIn {
  return {
    artists: referencedArtists(h, exs, img),
    events: evs.map(eventIn),
    exhibitions: exs.map(exhibitionIn),
    home: h ? homeIn(h) : { spotlight: null, focus: [], newArtists: [] },
  }
}
