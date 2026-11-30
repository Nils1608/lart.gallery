import type { Metadata } from 'next'

import { EditWorkForm } from '@/components/artist/EditWorkForm'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { currentUser, payloadClient } from '@/lib/data'
import { firstImage } from '@/lib/data.shared'
import { isArtistUser } from '@/lib/artistUser'
import { type Locale, t } from '@/lib/i18n'

type P = { params: Promise<{ locale: string; id: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).artistArea.editTitle, robots: { index: false, follow: false } }
}

/**
 * Künstlerbereich, Schritt 2 (erste Scheibe): ein eigenes Werk bearbeiten, mit Live-Vorschau.
 * Fremde oder nicht vorhandene Werke zeigen dieselbe Meldung, damit man nichts ausspähen kann.
 */
export default async function EditWork({ params }: P) {
  const { locale: raw, id: rawId } = await params
  const locale = raw as Locale
  const d = t(locale).artistArea
  const user = await currentUser()
  const artistId = isArtistUser(user)
  const back = `/${locale}/kuenstler`

  const body = (text: string, link = true) => (
    <>
      <Header locale={locale} />
      <main className="wrap artist-area">
        <h1 className="page-title">{d.editTitle}</h1>
        <p>{text}</p>
        {link && (
          <p>
            <a href={back}>{d.backToWorks}</a>
          </p>
        )}
      </main>
      <Footer locale={locale} />
    </>
  )

  if (artistId === null) return body(d.notArtist, false)

  const id = Number(rawId)
  const payload = await payloadClient()
  const work = Number.isInteger(id)
    ? await payload
        .findByID({ collection: 'works', id, depth: 2, overrideAccess: false, user })
        .catch(() => null)
    : null
  if (
    !work ||
    Number(typeof work.artist === 'object' ? work.artist?.id : work.artist) !== Number(artistId)
  )
    return body(d.noSuchWork)

  const media = firstImage(work)
  const src = media ? (media.sizes?.w480?.url ?? media.url ?? '') : ''

  return (
    <>
      <Header locale={locale} />
      <main className="wrap artist-area">
        <h1 className="page-title">{d.editTitle}</h1>
        <p className="small muted">{d.editHint}</p>
        <EditWorkForm
          d={d}
          workId={work.id}
          initial={{ title: work.title, year: work.year ?? null, altText: work.altText }}
          image={{ src, alt: work.altText }}
        />
        <p>
          <a href={back}>{d.backToWorks}</a>
        </p>
      </main>
      <Footer locale={locale} />
    </>
  )
}
