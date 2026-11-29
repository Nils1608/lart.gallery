import type { Metadata } from 'next'
import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { firstImage, leadWork, listArtists } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'
import { toImg } from '@/lib/media'
import { alternates } from '@/lib/seo'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ filter?: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).artists, alternates: alternates(locale, '/artists') }
}

/** In der Liste steht je ein Werk im Fokus, kein Porträt. */
export default async function Artists({ params, searchParams }: P) {
  const locale = (await params).locale as Locale
  const women = (await searchParams).filter === 'women'
  const d = t(locale)
  const list = await listArtists(locale, { women })
  return (
    <>
      <Header locale={locale} current="artists" />
      <main className="wrap">
        <h1 className={`page-title${women ? ' serif' : ''}`}>{women ? d.focus : d.artists}</h1>
        <nav className="filters" aria-label="Filter">
          <Link
            href={`/${locale}/artists`}
            {...(!women ? { 'aria-current': 'page' as const } : {})}
          >
            {d.all}
          </Link>
          <Link
            href={`/${locale}/artists?filter=women`}
            {...(women ? { 'aria-current': 'page' as const } : {})}
          >
            {d.women}
          </Link>
        </nav>
        <div className="artist-grid">
          {list.map((a) => {
            const img = toImg(firstImage(leadWork(a)))
            return (
              <Link key={a.id} className="artist-card" href={`/${locale}/artists/${a.slug}`}>
                <span className="tile">
                  {img && <Art img={img} sizes="(min-width:1024px) 30vw, 100vw" />}
                </span>
                <span className="artist-card__name">
                  {a.name}
                  {a.isNew && <span className="chip">{d.newArtist}</span>}
                </span>
                <span className="small muted">{a.location}</span>
              </Link>
            )
          })}
        </div>
      </main>
      <Footer locale={locale} />
    </>
  )
}
