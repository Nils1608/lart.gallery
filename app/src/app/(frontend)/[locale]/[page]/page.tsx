import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { page } from '@/lib/data'
import type { Locale } from '@/lib/i18n'
import { alternates } from '@/lib/seo'

type P = { params: Promise<{ locale: string; page: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, page: slug } = await params
  const p = await page(locale as Locale, slug)
  if (!p) return {}
  return {
    title: p.title,
    description: p.description ?? undefined,
    alternates: alternates(locale as Locale, `/${slug}`),
  }
}

/** Über und Rechtsseiten, je Sprache. */
export default async function ContentPage({ params }: P) {
  const { locale, page: slug } = await params
  const p = await page(locale as Locale, slug)
  if (!p) notFound()
  return (
    <>
      <Header locale={locale as Locale} current={slug === 'about' ? 'about' : undefined} />
      <main className="wrap prose">
        <h1 className="page-title">{p.title}</h1>
        {p.description && <p className="lead">{p.description}</p>}
        {p.content && <RichText data={p.content} />}
      </main>
      <Footer locale={locale as Locale} />
    </>
  )
}
