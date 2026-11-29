import { CalendarPlus } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { eventsOf, exhibitions, firstImage, home, leadWork } from '@/lib/data'
import { fmtDate, isLocale, type Locale, t } from '@/lib/i18n'
import { toImg } from '@/lib/media'
import { alternates, JsonLd } from '@/lib/seo'
import type { Artist } from '@/payload-types'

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
  const d = t(locale)
  const [h, exs, evs] = await Promise.all([home(locale), exhibitions(locale), eventsOf(locale)])
  const now = Date.now()

  // Große Wand, feste Reihenfolge: (1) laufende Ausstellung, (2) Eröffnung in den nächsten 4 Wochen, (3) Spotlight
  const running = exs.find(
    (e) => new Date(e.opening).getTime() <= now && (!e.end || new Date(e.end).getTime() >= now),
  )
  const soon = exs
    .filter(
      (e) =>
        new Date(e.opening).getTime() > now && new Date(e.opening).getTime() - now < 28 * 864e5,
    )
    .sort((a, b) => +new Date(a.opening) - +new Date(b.opening))[0]
  const ex = running ?? soon
  const heroArtist = (
    ex && typeof ex.artist === 'object'
      ? ex.artist
      : typeof h.spotlight === 'object'
        ? h.spotlight
        : null
  ) as Artist | null
  const kicker = running
    ? d.nowOnView
    : soon
      ? `${d.opening} ${fmtDate(locale, soon.opening, false)}`
      : d.spotlight
  const heroWork = heroArtist ? leadWork(heroArtist) : null
  const heroImg = toImg(firstImage(heroWork))
  const heroTitle = ex?.title ?? heroArtist?.threshold?.title ?? heroArtist?.name

  const focus = (h.focus ?? []).filter((a): a is Artist => typeof a === 'object')
  const fresh = (h.newArtists ?? []).filter((a): a is Artist => typeof a === 'object').slice(0, 3)
  const upcoming = evs.filter((e) => new Date(e.start).getTime() > now).slice(0, 2)

  return (
    <>
      <Header locale={locale} />
      <main className="wrap">
        <div className="home">
          {heroArtist && (
            <section className="hero" aria-labelledby="hero-title">
              <Link
                href={`/${locale}/artists/${heroArtist.slug}/works`}
                className="tile tile--hero"
                aria-label={`${d.viewWorks}: ${heroTitle}`}
              >
                {heroImg && <Art img={heroImg} sizes="(min-width:1024px) 60vw, 100vw" priority />}
              </Link>
              <p className="kicker" style={{ marginTop: 'var(--space-3)' }}>
                {kicker}
              </p>
              <h1 id="hero-title">{heroTitle}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {heroArtist.name}
                {ex?.end && running ? ` · ${d.until} ${fmtDate(locale, ex.end)}` : ''}
              </p>
              <div className="hero__meta">
                <Link className="link" href={`/${locale}/artists/${heroArtist.slug}/works`}>
                  <span>{d.viewWorks}</span>
                </Link>
              </div>
            </section>
          )}

          <aside
            className="mosaic"
            aria-label={locale === 'de' ? 'Mehr entdecken' : 'Discover more'}
          >
            {focus.length > 0 && (
              <Link className="spotlight" href={`/${locale}/artists?filter=women`}>
                <span>
                  <span className="spotlight__title">{d.focus}</span>
                  <br />
                  <span className="spotlight__go">
                    <span>{d.discover}</span> →
                  </span>
                </span>
              </Link>
            )}
            {fresh.map((a) => {
              const img = toImg(firstImage(leadWork(a)))
              return (
                <Link key={a.id} className="mtile" href={`/${locale}/artists/${a.slug}`}>
                  <span className="tile">{img && <Art img={img} sizes="200px" />}</span>
                  <span className="small muted">
                    {d.newArtist}: {a.name}
                  </span>
                </Link>
              )
            })}
            {upcoming.length > 0 && (
              <div className="wide event-tile">
                <p className="kicker">{d.upcoming}</p>
                {upcoming.map((e) => (
                  <div key={e.id}>
                    <p className="small" style={{ margin: 0 }}>
                      {fmtDate(locale, e.start)} · {e.title}, {e.place}
                      {typeof e.artist === 'object' && e.artist ? ` – ${e.artist.name}` : ''}
                    </p>
                    <a className="cal-link" href={`/${locale}/calendar/${e.id}.ics`}>
                      <CalendarPlus className="icon" aria-hidden /> <span>{d.addCal}</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>

        <section className="about">
          <p className="kicker">{d.aboutLart}</p>
          <div>
            {h.about && <p className="lead">{h.about}</p>}
            {h.buildingNote && <p className="muted small">{h.buildingNote}</p>}
            <Link className="link" href={`/${locale}/about`}>
              <span>{d.aboutLart}</span>
            </Link>
          </div>
        </section>
      </main>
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
