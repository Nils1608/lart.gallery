import 'server-only'

import { cookies } from 'next/headers'

import { payloadClient } from './data.shared'

export { qrPng, qrSvg, shortUrl } from './share.shared'

export async function publishedArtistExists(slug: string) {
  return (await resolveArtistSlug(slug)) === slug
}

/** Aktueller Kurzname zu einem (auch früheren) Kurznamen, oder null. */
export async function resolveArtistSlug(slug: string): Promise<string | null> {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'artists',
    depth: 0,
    limit: 1,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { or: [{ slug: { equals: slug } }, { 'formerSlugs.slug': { equals: slug } }] },
      ],
    },
  })
  return res.docs[0]?.slug ?? null
}

/** Gemerkte Sprache (Cookie aus dem Sprachwechsel), sonst Englisch. Keine Erkennung über den Browser. */
export async function rememberedLocale() {
  return (await cookies()).get('lart-lang')?.value === 'de' ? 'de' : 'en'
}
