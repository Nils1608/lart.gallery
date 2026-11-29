import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { Room } from '@/components/room/Room'
import { getArtist } from '@/lib/data'
import type { Locale } from '@/lib/i18n'
import { resolveArtistSlug } from '@/lib/share'
import { buildRoom } from '@/lib/room'
import { absUrl, alternates, JsonLd } from '@/lib/seo'

type P = { params: Promise<{ locale: string; slug: string; work: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug, work } = await params
  const a = await getArtist(locale as Locale, slug)
  const data = a ? await buildRoom(locale as Locale, a, work) : null
  const w = data && Object.values(data.works).find((x) => x.slug === work)
  if (!a || !w) return {}
  return {
    title: `${w.title} – ${a.name}`,
    description: w.text ?? undefined,
    alternates: alternates(locale as Locale, `/artists/${slug}/works/${work}`),
  }
}

/** Einzelnes Werk: direkt an der Wand, ohne Schwelle (z. B. aus der Suche). */
export default async function WorkPage({ params }: P) {
  const { locale, slug, work } = await params
  const a = await getArtist(locale as Locale, slug)
  if (!a) {
    const current = await resolveArtistSlug(slug)
    if (current && current !== slug)
      permanentRedirect(`/${locale}/artists/${current}/works/${work}`)
    notFound()
  }
  const data = await buildRoom(locale as Locale, a, work)
  const w = data && Object.values(data.works).find((x) => x.slug === work)
  if (!data || !w) notFound()
  const wall = data.walls[data.startIndex]
  return (
    <>
      <Room data={data} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'VisualArtwork',
          name: w.title,
          dateCreated: w.year ? String(w.year) : undefined,
          artMedium: w.material ?? undefined,
          size: w.dimensions ?? undefined,
          creator: { '@type': 'Person', name: a.name, url: absUrl(`/${locale}/artists/${a.slug}`) },
          description: w.text ?? undefined,
          image: wall && wall.kind === 'image' ? absUrl(wall.img.src) : undefined,
          url: absUrl(`/${locale}/artists/${a.slug}/works/${w.slug}`),
        }}
      />
    </>
  )
}
