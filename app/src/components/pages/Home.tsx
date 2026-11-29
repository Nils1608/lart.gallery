import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { artistBy, type SiteIn } from '@/lib/viewData'

import { CalLink } from './CalLink'
import { Tile } from './Tile'

/** Startseite: große Wand (laufende Ausstellung, Eröffnung in 4 Wochen oder Spotlight), Mosaik, Über uns. */
export function HomePage({ locale, site, now }: { locale: Locale; site: SiteIn; now: number }) {
  const d = t(locale)
  const { exhibitions: exs, home: h } = site
  const time = (s: string) => new Date(s).getTime()

  const running = exs.find((e) => time(e.opening) <= now && (!e.end || time(e.end) >= now))
  const soon = exs
    .filter((e) => time(e.opening) > now && time(e.opening) - now < 28 * 864e5)
    .sort((a, b) => time(a.opening) - time(b.opening))[0]
  const ex = running ?? soon
  const hero = artistBy(site, ex?.artist || h.spotlight)
  const kicker = running
    ? d.nowOnView
    : soon
      ? `${d.opening} ${fmtDate(locale, soon.opening, false)}`
      : d.spotlight
  const heroTitle = ex?.title ?? hero?.thresholdTitle ?? hero?.name

  const fresh = h.newArtists
    .map((s) => artistBy(site, s))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .slice(0, 3)
  const upcoming = site.events.filter((e) => time(e.start) > now).slice(0, 2)

  return (
    <main className="wrap">
      <div className="home">
        {hero && (
          <section className="hero" aria-labelledby="hero-title">
            <Link
              href={`/${locale}/artists/${hero.slug}/works`}
              className="tile tile--hero"
              aria-label={`${d.viewWorks}: ${heroTitle}`}
            >
              {hero.lead?.img && (
                <Art img={hero.lead.img} sizes="(min-width:1024px) 60vw, 100vw" priority />
              )}
            </Link>
            <p className="kicker" style={{ marginTop: 'var(--space-3)' }}>
              {kicker}
            </p>
            <h1 id="hero-title">{heroTitle}</h1>
            <p className="muted" style={{ margin: 0 }}>
              {hero.name}
              {ex?.end && running ? ` · ${d.until} ${fmtDate(locale, ex.end)}` : ''}
            </p>
            <div className="hero__meta">
              <Link className="link" href={`/${locale}/artists/${hero.slug}/works`}>
                <span>{d.viewWorks}</span>
              </Link>
            </div>
          </section>
        )}

        <aside className="mosaic" aria-label={locale === 'de' ? 'Mehr entdecken' : 'Discover more'}>
          {h.focus.length > 0 && (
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
          {fresh.map((a) => (
            <Link key={a.slug} className="mtile" href={`/${locale}/artists/${a.slug}`}>
              <Tile work={a.lead} sizes="200px" />
              <span className="small muted">
                {d.newArtist}: {a.name}
              </span>
            </Link>
          ))}
          {upcoming.length > 0 && (
            <div className="wide event-tile">
              <p className="kicker">{d.upcoming}</p>
              {upcoming.map((e) => (
                <div key={e.id}>
                  <p className="small" style={{ margin: 0 }}>
                    {fmtDate(locale, e.start)} · {e.title}, {e.place}
                    {e.artistName ? ` – ${e.artistName}` : ''}
                  </p>
                  <CalLink e={e} locale={locale} />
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
  )
}
