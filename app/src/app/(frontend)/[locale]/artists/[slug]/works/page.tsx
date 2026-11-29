import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { Room } from '@/components/room/Room'
import { getArtist } from '@/lib/data'
import type { Locale } from '@/lib/i18n'
import { resolveArtistSlug } from '@/lib/share'
import { buildRoom } from '@/lib/room'
import { alternates } from '@/lib/seo'

type P = { params: Promise<{ locale: string; slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params
  const a = await getArtist(locale as Locale, slug)
  if (!a) return {}
  return {
    title: `${a.threshold?.title ?? a.name} – ${a.name}`,
    alternates: alternates(locale as Locale, `/artists/${slug}/works`),
  }
}

/** Werkansicht mit Schwelle. */
export default async function RoomPage({ params }: P) {
  const { locale, slug } = await params
  const a = await getArtist(locale as Locale, slug)
  if (!a) {
    const current = await resolveArtistSlug(slug)
    if (current && current !== slug) permanentRedirect(`/${locale}/artists/${current}/works`)
    notFound()
  }
  const data = await buildRoom(locale as Locale, a)
  if (!data) notFound()
  return <Room data={data} />
}
