import 'server-only'

import { headers as getHeaders } from 'next/headers'
import { cache } from 'react'
import { getPayload } from 'payload'

import config from '@payload-config'
import type { Artist, Media, User, Work } from '@/payload-types'

import type { Locale } from './i18n'

export const payloadClient = cache(() => getPayload({ config }))

/** Angemeldete Person (Payload-Sitzung aus dem Cookie) oder null. */
export const currentUser = cache(async (): Promise<User | null> => {
  const payload = await payloadClient()
  const { user } = await payload.auth({ headers: await getHeaders() })
  return (user as User | null) ?? null
})

/** Alle Abfragen laufen mit den Rechten der Besucher*in (Preis nur angemeldet, Verborgenes nie). */
async function q() {
  return { payload: await payloadClient(), user: await currentUser() }
}

export async function listArtists(locale: Locale, opts: { women?: boolean } = {}) {
  const { payload, user } = await q()
  const res = await payload.find({
    collection: 'artists',
    locale,
    depth: 3,
    limit: 200,
    sort: 'name',
    overrideAccess: false,
    user,
    where: {
      and: [
        { _status: { equals: 'published' } },
        ...(opts.women ? [{ listedAsWoman: { equals: true } }] : []),
      ],
    },
  })
  return res.docs
}

export async function getArtist(locale: Locale, slug: string) {
  const { payload, user } = await q()
  const res = await payload.find({
    collection: 'artists',
    locale,
    depth: 4,
    limit: 1,
    overrideAccess: false,
    user,
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
  })
  return res.docs[0] ?? null
}

export async function worksOf(locale: Locale, artistId: number) {
  const { payload, user } = await q()
  const res = await payload.find({
    collection: 'works',
    locale,
    depth: 2,
    limit: 500,
    overrideAccess: false,
    user,
    sort: '-year',
    where: {
      and: [
        { artist: { equals: artistId } },
        { _status: { equals: 'published' } },
        { hidden: { not_equals: true } },
      ],
    },
  })
  return res.docs
}

export async function seriesOf(locale: Locale, artistId: number) {
  const { payload, user } = await q()
  return (
    await payload.find({
      collection: 'series',
      locale,
      depth: 0,
      limit: 100,
      overrideAccess: false,
      user,
      where: { artist: { equals: artistId } },
    })
  ).docs
}

export async function eventsOf(locale: Locale, artistId?: number) {
  const { payload } = await q()
  return (
    await payload.find({
      collection: 'events',
      locale,
      depth: 1,
      limit: 200,
      sort: 'start',
      where: artistId ? { artist: { equals: artistId } } : {},
    })
  ).docs
}

export async function exhibitions(locale: Locale) {
  const { payload } = await q()
  return (
    await payload.find({
      collection: 'exhibitions',
      locale,
      depth: 4,
      limit: 100,
      sort: '-opening',
    })
  ).docs
}

export async function home(locale: Locale) {
  const { payload, user } = await q()
  return payload.findGlobal({ slug: 'home', locale, depth: 4, overrideAccess: false, user })
}

export async function page(locale: Locale, slug: string) {
  const { payload, user } = await q()
  const res = await payload.find({
    collection: 'pages',
    locale,
    limit: 1,
    overrideAccess: false,
    user,
    where: { slug: { equals: slug } },
  })
  return res.docs[0] ?? null
}

export async function roomSettings() {
  const payload = await payloadClient()
  try {
    const s = await payload.findGlobal({ slug: 'settings', overrideAccess: true, depth: 0 })
    return { minWallScale: s.room?.minWallScale ?? 0.5 }
  } catch {
    return { minWallScale: 0.5 }
  }
}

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
