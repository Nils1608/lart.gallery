import type { Metadata } from 'next'

import { ArtistSignIn } from '@/components/artist/ArtistSignIn'
import { WorkForm } from '@/components/artist/WorkForm'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { currentUser, payloadClient } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'
import { isArtistUser } from '@/lib/artistUser'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).artistArea.title, robots: { index: false, follow: false } }
}

/**
 * Künstlerbereich, Schritt 1: Werke sehen und ein neues anlegen. Nur für angemeldete Künstler*innen;
 * die Liste läuft mit deren Rechten (nur eigene Werke, auch Entwürfe und verborgene).
 */
export default async function ArtistArea({ params }: P) {
  const locale = (await params).locale as Locale
  const d = t(locale).artistArea
  const user = await currentUser()
  const artistId = isArtistUser(user)

  if (artistId === null) {
    return (
      <>
        <Header locale={locale} />
        <main className="wrap artist-area">
          <h1 className="page-title">{d.title}</h1>
          <p>{d.notArtist}</p>
          {!user && <ArtistSignIn d={d} locale={locale} />}
          <p>
            <a href={`/${locale}`}>{d.back}</a>
          </p>
        </main>
        <Footer locale={locale} />
      </>
    )
  }

  const payload = await payloadClient()
  const works = await payload.find({
    collection: 'works',
    where: { artist: { equals: artistId } },
    sort: '-createdAt',
    limit: 200,
    depth: 0,
    overrideAccess: false,
    user,
  })

  return (
    <>
      <Header locale={locale} />
      <main className="wrap artist-area">
        <h1 className="page-title">{d.title}</h1>
        <section aria-labelledby="works-h">
          <h2 id="works-h">{d.works}</h2>
          {works.docs.length === 0 ? (
            <p>{d.noWorks}</p>
          ) : (
            <ul className="artist-works">
              {works.docs.map((w) => (
                <li key={w.id}>
                  <strong>{w.title}</strong> <span>{w.year}</span>
                  <a href={`/${locale}/kuenstler/werk/${w.id}`} className="link">
                    <span>{d.edit}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p>
          <a href={`/${locale}/kuenstler/raum`} className="link">
            <span>{d.orderLink}</span>
          </a>
        </p>
        <section aria-labelledby="new-h">
          <h2 id="new-h">{d.newWork}</h2>
          <p>{d.newHint}</p>
          <WorkForm d={d} artistId={artistId} />
        </section>
      </main>
      <Footer locale={locale} />
    </>
  )
}
