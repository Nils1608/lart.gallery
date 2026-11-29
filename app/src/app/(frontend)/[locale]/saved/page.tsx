import type { Metadata } from 'next'

import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { SavedList } from '@/components/site/SavedList'
import { type Locale, t } from '@/lib/i18n'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).saved, robots: { index: false } }
}

/** Merkliste: liegt nur auf dem Gerät. Sammelanfrage folgt. */
export default async function Saved({ params }: P) {
  const locale = (await params).locale as Locale
  return (
    <>
      <Header locale={locale} current="saved" />
      <main className="wrap saved-grid">
        <h1 className="page-title">{t(locale).saved}</h1>
        <SavedList locale={locale} />
      </main>
      <Footer locale={locale} />
    </>
  )
}
