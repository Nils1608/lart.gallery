import { CalendarPlus } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { eventsOf, exhibitions, firstImage, leadWork } from '@/lib/data'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { toImg } from '@/lib/media'
import { alternates, JsonLd } from '@/lib/seo'
import type { Artist } from '@/payload-types'

type P = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const locale = (await params).locale as Locale
  return { title: t(locale).exhibitions, alternates: alternates(locale, '/exhibitions') }
}

/** Ausstellungen bei L'ART und der Kalender (Termine der Künstler*innen anderswo). */
export default async function Exhibitions({ params }: P) {
  const locale = (await params).locale as Locale
  const d = t(locale)
  const [exs, evs] = await Promise.all([exhibitions(locale), eventsOf(locale)])
  const now = Date.now()
  const upcoming = evs.filter((e) => new Date(e.end ?? e.start).getTime() >= now)
  return (
    <>
      <Header locale={locale} current="exhibitions" />
      <main className="wrap">
        <h1 className="page-title">{d.exhibitions}</h1>
        <div className="artist-grid">
          {exs.map((e) => {
            const a = e.artist as Artist
            const img = toImg(firstImage(leadWork(a)))
            const running =
              new Date(e.opening).getTime() <= now && (!e.end || new Date(e.end).getTime() >= now)
            return (
              <Link key={e.id} className="artist-card" href={`/${locale}/artists/${a.slug}/works`}>
                <span className="tile">
                  {img && <Art img={img} sizes="(min-width:1024px) 30vw, 100vw" />}
                </span>
                <span className="kicker" style={{ marginTop: 'var(--space-2)' }}>
                  {running ? d.nowOnView : `${d.opening} ${fmtDate(locale, e.opening)}`}
                </span>
                <span className="serif" style={{ fontSize: 'var(--fs-title)', lineHeight: 1.1 }}>
                  {e.title}
                </span>
                <span className="small muted">
                  {a.name}
                  {e.end
                    ? ` · ${fmtDate(locale, e.opening, false)} – ${fmtDate(locale, e.end)}`
                    : ''}
                </span>
              </Link>
            )
          })}
        </div>

        <section className="section" aria-labelledby="cal">
          <h2 id="cal" className="section-label">
            {d.calendar}
          </h2>
          {upcoming.length === 0 && <p className="muted small">{d.noEvents}</p>}
          <ul className="plain-list">
            {upcoming.map((e) => (
              <li key={e.id}>
                <span className="small">
                  {fmtDate(locale, e.start)}
                  {e.end ? ` – ${fmtDate(locale, e.end)}` : ''} · {e.title}, {e.place}
                  {typeof e.artist === 'object' && e.artist ? ` – ${e.artist.name}` : ''}
                </span>
                <a className="cal-link" href={`/${locale}/calendar/${e.id}.ics`}>
                  <CalendarPlus className="icon" aria-hidden /> <span>{d.addCal}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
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
