import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { ProfilePage } from '@/components/pages/Profile'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { artistIn, eventIn } from '@/lib/adapt'
import { eventsOf, getArtist, seriesOf, worksOf } from '@/lib/data'
import type { Locale } from '@/lib/i18n'
import { absUrl, alternates, JsonLd } from '@/lib/seo'
import { resolveArtistSlug, shortUrl } from '@/lib/share'

type P = { params: Promise<{ locale: string; slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params
  const a = await getArtist(locale as Locale, slug)
  if (!a) return {}
  // Vorschau beim Teilen eines Links: die digitale Visitenkarte im Querformat
  const image = { url: `/a/${slug}/card.png?format=og`, width: 1200, height: 630, alt: a.name }
  return {
    title: a.name,
    description: a.shortText ?? undefined,
    alternates: alternates(locale as Locale, `/artists/${slug}`),
    openGraph: {
      type: 'profile',
      title: `${a.name} – L'ART`,
      url: `/${locale}/artists/${slug}`,
      images: [image],
    },
    twitter: { card: 'summary_large_image', images: [image.url] },
  }
}

export default async function Profile({ params }: P) {
  const { locale: lp, slug } = await params
  const locale = lp as Locale
  const a = await getArtist(locale, slug)
  if (!a) {
    const current = await resolveArtistSlug(slug)
    if (current && current !== slug) permanentRedirect(`/${locale}/artists/${current}`)
    notFound()
  }
  const [works, series, events] = await Promise.all([
    worksOf(locale, a.id),
    seriesOf(locale, a.id),
    eventsOf(locale, a.id),
  ])
  return (
    <>
      <Header locale={locale} current="artists" />
      <ProfilePage
        locale={locale}
        artist={artistIn(a, { works, series })}
        events={events.map(eventIn)}
        share={{ url: shortUrl(a.slug!) }}
        now={Date.now()}
      />
      <Footer locale={locale} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: a.name,
          homeLocation: a.location ?? undefined,
          description: a.shortText ?? undefined,
          url: absUrl(`/${locale}/artists/${a.slug}`),
          identifier: shortUrl(a.slug!),
          sameAs: [a.website, ...(a.socials ?? []).map((s) => s.url)].filter(Boolean),
        }}
      />
    </>
  )
}
