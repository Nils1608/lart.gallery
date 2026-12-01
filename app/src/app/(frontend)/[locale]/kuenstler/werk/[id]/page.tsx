import type { Metadata } from 'next'

import { EditWorkForm } from '@/components/artist/EditWorkForm'
import { RestoreVersion } from '@/components/artist/RestoreVersion'
import { WallsEditor, type WallItem } from '@/components/artist/WallsEditor'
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

  const workEn = await payload
    .findByID({
      collection: 'works',
      id: work.id,
      depth: 0,
      locale: 'en',
      overrideAccess: false,
      user,
    })
    .catch(() => null)

  const versions = await payload
    .findVersions({
      collection: 'works',
      where: { parent: { equals: work.id } },
      sort: '-updatedAt',
      limit: 20,
      depth: 0,
      overrideAccess: false,
      user,
    })
    .then((r) => r.docs)
    .catch(() => [])

  const hasLegacyMedia = (work.walls ?? []).some((w) => w.blockType === 'medien' && !w.bunnyVideoId)
  const wallItems: WallItem[] = (work.walls ?? []).flatMap((w, i) => {
    if (w.blockType === 'medien')
      return w.bunnyVideoId
        ? {
            key: `w${i}-${w.id ?? ''}`,
            id: w.id ?? undefined,
            kind: 'medien',
            mediaKind: w.kind === 'audio' ? 'audio' : 'video',
            bunnyVideoId: w.bunnyVideoId,
          }
        : []
    const mediaOf = (m: unknown) =>
      typeof m === 'object' && m && 'id' in m ? Number((m as { id: unknown }).id) : Number(m)
    const key = `w${i}-${w.id ?? ''}`
    if (w.blockType === 'text')
      return { key, id: w.id ?? undefined, kind: 'text', text: w.text ?? '' }
    if (w.blockType === 'gruppe')
      return { key, id: w.id ?? undefined, kind: 'gruppe', mediaIds: (w.images ?? []).map(mediaOf) }
    if (w.blockType === 'detail')
      return { key, id: w.id ?? undefined, kind: 'detail', mediaId: mediaOf(w.image) }
    return { key, id: w.id ?? undefined, kind: 'einzelwerk', mediaId: mediaOf(w.image) }
  })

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
          initial={{
            title: work.title,
            year: work.year ?? null,
            altText: work.altText,
            altTextEn: workEn?.altText ?? '',
            availability: work.availability,
            priceOnRequest: !!work.priceOnRequest,
            price: work.price ?? null,
          }}
          image={{ src, alt: work.altText }}
        />
        {hasLegacyMedia ? (
          <p className="small muted">{d.wallsMediaNote}</p>
        ) : (
          <WallsEditor d={d} workId={work.id} altText={work.altText} initial={wallItems} />
        )}
        <section aria-labelledby="history-h">
          <h2 id="history-h">{d.history}</h2>
          {versions.length === 0 ? (
            <p>{d.historyEmpty}</p>
          ) : (
            <ol className="artist-history">
              {versions.map((v, i) => (
                <li key={v.id}>
                  {d.historyLead}{' '}
                  {new Date(v.updatedAt).toLocaleString(locale === 'de' ? 'de-DE' : 'en-GB', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Europe/Berlin',
                  })}
                  {' — '}
                  {v.version?.title}
                  {i === 0 ? (
                    <span className="small muted"> — {d.currentVersion}</span>
                  ) : (
                    <RestoreVersion d={d} workId={work.id} versionId={v.id} />
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
        <p>
          <a href={back}>{d.backToWorks}</a>
        </p>
      </main>
      <Footer locale={locale} />
    </>
  )
}
