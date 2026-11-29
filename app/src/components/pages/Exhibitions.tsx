import Link from 'next/link'

import { fmtDate, type Locale, t } from '@/lib/i18n'
import { artistBy, type SiteIn } from '@/lib/viewData'

import { CalLink } from './CalLink'
import { Tile } from './Tile'

/** Ausstellungen bei L'ART und der Kalender (Termine der Künstler*innen anderswo). */
export function ExhibitionsPage({
  locale,
  site,
  now,
}: {
  locale: Locale
  site: SiteIn
  now: number
}) {
  const d = t(locale)
  const time = (s: string) => new Date(s).getTime()
  const upcoming = site.events.filter((e) => time(e.end ?? e.start) >= now)
  return (
    <main className="wrap">
      <h1 className="page-title">{d.exhibitions}</h1>
      <div className="artist-grid">
        {site.exhibitions.map((e) => {
          const a = artistBy(site, e.artist)
          const running = time(e.opening) <= now && (!e.end || time(e.end) >= now)
          return (
            <Link key={e.id} className="artist-card" href={`/${locale}/artists/${e.artist}/works`}>
              <Tile work={a?.lead ?? null} />
              <span className="kicker" style={{ marginTop: 'var(--space-2)' }}>
                {running ? d.nowOnView : `${d.opening} ${fmtDate(locale, e.opening)}`}
              </span>
              <span className="serif" style={{ fontSize: 'var(--fs-title)', lineHeight: 1.1 }}>
                {e.title}
              </span>
              <span className="small muted">
                {a?.name}
                {e.end ? ` · ${fmtDate(locale, e.opening, false)} – ${fmtDate(locale, e.end)}` : ''}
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
                {e.artistName ? ` – ${e.artistName}` : ''}
              </span>
              <CalLink e={e} locale={locale} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
