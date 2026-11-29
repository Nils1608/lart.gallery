import type { Metadata } from 'next'

import { HomePage } from '@/components/pages/Home'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { siteIn } from '@/lib/adapt'
import { eventsOf, exhibitions, home } from '@/lib/data'
import { isLocale, type Locale, t } from '@/lib/i18n'
import { alternates, JsonLd } from '@/lib/seo'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params
  const l = (isLocale(locale) ? locale : 'en') as Locale
  return {
    title: { absolute: "L'ART" },
    description: t(l).aboutLart,
    alternates: alternates(l, '/'),
  }
}

export default async function Home({ params }: P) {
  const { locale: lp } = await params
  const locale = lp as Locale
  const [h, exs, evs] = await Promise.all([home(locale), exhibitions(locale), eventsOf(locale)])
  const site = siteIn(h, exs, evs)
  return (
    <>
      <Header locale={locale} />
      <HomePage locale={locale} site={site} now={Date.now()} />
      <Footer locale={locale} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ArtGallery',
          name: "L'ART",
          url: '/',
          description: h.about ?? undefined,
        }}
      />
    </>
  )
}
