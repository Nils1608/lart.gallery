import 'server-only'

import { cookies } from 'next/headers'
import QRCode from 'qrcode'

import { payloadClient } from './data'

const base = () => (process.env.SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Kurze, teilbare Adresse einer Künstler*in: lart.gallery/a/<name> (entschieden 29.11.2026). */
export const shortUrl = (slug: string) => `${base()}/a/${slug}`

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

/** QR-Code ohne Fremddienst, auf dem eigenen Server erzeugt. Schwarz auf Weiß, damit jede Kamera ihn liest. */
export const qrSvg = (url: string) =>
  QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
  })
export const qrPng = (url: string) =>
  QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 1200 })
