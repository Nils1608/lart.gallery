import type { Metadata } from 'next'

import { RoomOrder, type RoomOrderItem } from '@/components/artist/RoomOrder'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { isArtistUser } from '@/lib/artistUser'
import { currentUser, payloadClient } from '@/lib/data'
import { type Locale, t } from '@/lib/i18n'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).artistArea.orderTitle, robots: { index: false, follow: false } }
}

/** Künstlerbereich, Schritt 2 (zweite Scheibe): die Wandfolge des eigenen Raums ordnen. */
export default async function OrderRoom({ params }: P) {
  const locale = (await params).locale as Locale
  const d = t(locale).artistArea
  const user = await currentUser()
  const artistId = isArtistUser(user)
  const back = `/${locale}/kuenstler`

  if (artistId === null)
    return (
      <>
        <Header locale={locale} />
        <main className="wrap artist-area">
          <h1 className="page-title">{d.orderTitle}</h1>
          <p>{d.notArtist}</p>
        </main>
        <Footer locale={locale} />
      </>
    )

  const payload = await payloadClient()
  const artist = await payload
    .findByID({ collection: 'artists', id: artistId, depth: 1, overrideAccess: false, user })
    .catch(() => null)

  const items: RoomOrderItem[] = (artist?.room ?? []).map((b) => {
    if (b.blockType === 'werk') {
      const title = typeof b.work === 'object' && b.work ? b.work.title : ''
      return { id: b.id ?? '', label: `${d.kindWork}: ${title || '—'}` }
    }
    const text = (b.text ?? '').replace(/\s+/g, ' ').slice(0, 50)
    return { id: b.id ?? '', label: `${d.kindText}: ${text || '—'}` }
  })

  return (
    <>
      <Header locale={locale} />
      <main className="wrap artist-area">
        <h1 className="page-title">{d.orderTitle}</h1>
        <p className="small muted">{d.orderHint}</p>
        {items.length === 0 ? <p>{d.orderEmpty}</p> : <RoomOrder d={d} items={items} />}
        <p>
          <a href={back}>{d.backToWorks}</a>
        </p>
      </main>
      <Footer locale={locale} />
    </>
  )
}
