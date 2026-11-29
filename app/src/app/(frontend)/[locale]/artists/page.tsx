import type { Metadata } from 'next'

import { ArtistsPage } from '@/components/pages/Artists'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { artistIn } from '@/lib/adapt'
import { listArtists } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'
import { alternates } from '@/lib/seo'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ filter?: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).artists, alternates: alternates(locale, '/artists') }
}

export default async function Artists({ params, searchParams }: P) {
  const locale = (await params).locale as Locale
  const women = (await searchParams).filter === 'women'
  const list = await listArtists(locale, { women })
  return (
    <>
      <Header locale={locale} current="artists" />
      <ArtistsPage locale={locale} artists={list.map((a) => artistIn(a))} women={women} />
      <Footer locale={locale} />
    </>
  )
}
