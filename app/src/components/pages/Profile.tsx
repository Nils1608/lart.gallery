import { FilePdf } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { ReadMore } from '@/components/site/ReadMore'
import { ShareArtist, type ShareAssets } from '@/components/site/ShareArtist'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { availabilityText } from '@/lib/labels'
import type { ArtistIn, EventIn, WorkIn } from '@/lib/viewData'

import { CalLink } from './CalLink'
import { JumpLink } from './JumpLink'
import { Tile } from './Tile'

function WorkCard({ w, artist, locale }: { w: WorkIn; artist: string; locale: Locale }) {
  return (
    <Link className="work-card" href={`/${locale}/artists/${artist}/works/${w.slug}`}>
      <Tile work={w} sizes="(min-width:1024px) 20vw, 46vw" />
      <span className="label">
        <span className="label__title">{w.title}</span>
        {w.year ? `, ${w.year}` : ''}
      </span>
    </Link>
  )
}

/** Profil: das Werk steht zuerst, dann Werke (nach Reihen), Über, Kontakt. */
export function ProfilePage({
  locale,
  artist: a,
  events,
  share,
  now,
}: {
  locale: Locale
  artist: ArtistIn
  /** Termine dieser Künstler*in */
  events: EventIn[]
  share: { url: string; assets?: ShareAssets }
  now: number
}) {
  const d = t(locale)
  const roomHref = `/${locale}/artists/${a.slug}/works`
  const time = (s: string) => new Date(s).getTime()
  const upcoming = events.filter((e) => time(e.end ?? e.start) >= now)
  const past = events.filter((e) => time(e.end ?? e.start) < now)
  const bySeries = a.series
    .map((s) => ({ s, ws: a.works.filter((w) => w.series === s.id) }))
    .filter((x) => x.ws.length)
  const single = a.works.filter((w) => !w.series)

  return (
    <main>
      <div className="wrap">
        <div className="profile-lead">
          <div>
            <Link href={roomHref} className="tile" aria-label={d.viewWorks}>
              {a.lead?.img && (
                <Art img={a.lead.img} sizes="(min-width:1024px) 60vw, 100vw" priority />
              )}
            </Link>
            {a.lead && (
              <p className="label" style={{ marginTop: 'var(--space-2)' }}>
                <span className="label__title">{a.lead.title}</span>, {a.lead.rest}
                <br />
                <span
                  className={`label__status${a.lead.availability === 'verkauft' ? ' label__status--sold' : ''}`}
                >
                  {availabilityText(a.lead, d)}
                </span>
              </p>
            )}
          </div>
          <div className="profile-head">
            <h1 className="profile-name">{a.name}</h1>
            {a.location && (
              <p className="muted" style={{ margin: 0 }}>
                {d.lives} {a.location}.
              </p>
            )}
            <Link className="link" href={roomHref}>
              <span>{d.viewWorks}</span>
            </Link>
            <ShareArtist
              url={share.url}
              slug={a.slug}
              name={a.name}
              labels={d.share}
              assets={share.assets}
            />
          </div>
        </div>
      </div>

      <nav className="jumpbar" aria-label={locale === 'de' ? 'Profil' : 'Profile'}>
        <JumpLink to="works">{d.works}</JumpLink>
        <JumpLink to="about">{d.aboutArtist}</JumpLink>
        <JumpLink to="contact">{d.contact}</JumpLink>
      </nav>

      <div className="wrap">
        <section className="section" id="works">
          {bySeries.map(({ s, ws }) => (
            <div key={s.id} style={{ marginBottom: 'var(--space-6)' }}>
              <h2 className="section-label">
                {s.title} {s.year ? `(${s.year})` : ''}
              </h2>
              {s.intro && <p className="small muted">{s.intro}</p>}
              <div className="work-grid">
                {ws.map((w) => (
                  <WorkCard key={w.id} w={w} artist={a.slug} locale={locale} />
                ))}
              </div>
            </div>
          ))}
          {single.length > 0 && (
            <>
              <h2 className="section-label">{d.single}</h2>
              <div className="work-grid">
                {single.map((w) => (
                  <WorkCard key={w.id} w={w} artist={a.slug} locale={locale} />
                ))}
              </div>
            </>
          )}
        </section>

        <section className="section" id="about">
          <div className="cols">
            <div>
              {a.quote && <p className="quote">„{a.quote}“</p>}
              {a.shortText && <ReadMore text={a.shortText} more={a.longText} label={d.readMore} />}
              {upcoming.length > 0 && (
                <>
                  <h2 className="section-label">{d.upcoming}</h2>
                  <ul className="plain-list">
                    {upcoming.map((e) => (
                      <li key={e.id}>
                        <span className="small">
                          {fmtDate(locale, e.start)}
                          {e.end ? ` – ${fmtDate(locale, e.end)}` : ''} · {e.title}, {e.place}
                        </span>
                        <CalLink e={e} locale={locale} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div>
              {a.bio && (
                <>
                  <h2 className="section-label">{d.bio}</h2>
                  <p className="small">{a.bio}</p>
                </>
              )}
              {a.awards && (
                <p className="small">
                  <span className="muted">{d.awards}: </span>
                  {a.awards}
                </p>
              )}
              {a.cvUrl && (
                <a className="cal-link" href={a.cvUrl}>
                  <FilePdf className="icon" aria-hidden /> <span>{d.cv}</span>
                </a>
              )}
              {past.length > 0 && (
                <>
                  <h2 className="section-label">{d.past}</h2>
                  <ul className="plain-list small">
                    {past.map((e) => (
                      <li key={e.id}>
                        {new Date(e.start).getFullYear()} · {e.title}, {e.place}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="section" id="contact">
          <h2 className="section-label">{d.contact}</h2>
          <p className="small muted" style={{ maxWidth: '32rem' }}>
            {locale === 'de'
              ? 'Anfragen zu einem Werk stellen Sie direkt im Raum, im Blatt des Werks. Ein Kontaktformular für das Profil folgt.'
              : 'Inquire about a work directly in the room, in the work’s sheet. A contact form for the profile will follow.'}
          </p>
          <Link className="link" href={roomHref}>
            <span>{d.viewWorks}</span>
          </Link>
        </section>
      </div>
    </main>
  )
}
