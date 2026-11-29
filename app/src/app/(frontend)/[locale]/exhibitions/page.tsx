import type { Metadata } from 'next'

import { ExhibitionsPage } from '@/components/pages/Exhibitions'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { siteIn } from '@/lib/adapt'
import { eventsOf, exhibitions } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'
import { alternates, JsonLd } from '@/lib/seo'
import type { Artist } from '@/payload-types'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).exhibitions, alternates: alternates(locale, '/exhibitions') }
}

export default async function Exhibitions({ params }: P) {
  const locale = (await params).locale as Locale
  const [exs, evs] = await Promise.all([exhibitions(locale), eventsOf(locale)])
  return (
    <>
      <Header locale={locale} current="exhibitions" />
      <ExhibitionsPage locale={locale} site={siteIn(null, exs, evs)} now={Date.now()} />
      <Footer locale={locale} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': exs.map((e) => ({
            '@type': 'ExhibitionEvent',
            name: e.title,
            startDate: e.opening,
            endDate: e.end ?? undefined,
            organizer: { '@type': 'ArtGallery', name: "L'ART" },
            location: {
              '@type': 'VirtualLocation',
              url: `/${locale}/artists/${(e.artist as Artist).slug}/works`,
            },
          })),
        }}
      />
    </>
  )
}
