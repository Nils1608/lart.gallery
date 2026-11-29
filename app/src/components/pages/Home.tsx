import Link from 'next/link'

import { Art } from '@/components/site/Art'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { type ArtistIn, artistBy, type RoomInfo, type SiteIn } from '@/lib/viewData'

import { CalLink } from './CalLink'
import { HangRow } from './HangRow'

/** Badges zum Raum: Wände, Video, Ton, Gruppe, Installation. Nur, was die Raumdaten hergeben. */
function RoomBadges({ locale, room, walls }: { locale: Locale; room?: RoomInfo; walls?: boolean }) {
  if (!room) return null
  const d = t(locale)
  const items = [
    walls && d.wallsN(room.walls),
    room.video && d.badgeVideo,
    room.sound && d.badgeSound,
    room.group && d.badgeGroup,
    room.installation && d.installation,
  ].filter((x): x is string => !!x)
  if (!items.length) return null
  return (
    <ul className="badges" aria-label={locale === 'de' ? 'Im Raum' : 'In the room'}>
      {items.map((x) => (
        <li key={x} className="badge">
          {x}
        </li>
      ))}
    </ul>
  )
}

const dateParts = (locale: Locale, s: string) => {
  const d = new Date(s)
  const l = locale === 'de' ? 'de-DE' : 'en-GB'
  return {
    day: d.toLocaleDateString(l, { day: 'numeric' }),
    month: d.toLocaleDateString(l, { month: 'short' }),
  }
}

/**
 * Startseite „Hängung“: das Hauptwerk (laufende Ausstellung, Eröffnung in 4 Wochen oder Spotlight)
 * hängt groß auf heller Wand, darunter weitere Räume in echten Proportionen auf einer Linie.
 */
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

  // Weitere Räume: zuerst die neuen Künstler*innen, dann die übrigen, die auf der Startseite vorkommen.
  const seen = new Set<string>(hero ? [hero.slug] : [])
  const others: ArtistIn[] = []
  for (const slug of [...h.newArtists, ...site.artists.map((a) => a.slug)]) {
    const a = artistBy(site, slug)
    if (a?.lead?.img && !seen.has(a.slug)) {
      seen.add(a.slug)
      others.push(a)
    }
  }
  const rooms = others.slice(0, 8)
  const upcoming = site.events.filter((e) => time(e.start) > now).slice(0, 3)
  const href = (a: ArtistIn) => `/${locale}/artists/${a.slug}/works`

  return (
    <main className="wrap">
      <div className="home home--hang">
        {hero && (
          <section className="hero" aria-labelledby="hero-title">
            <Link href={href(hero)} className="hero__wall" aria-label={`${d.viewWorks}: ${heroTitle}`}>
              {hero.lead?.img && (
                <Art img={hero.lead.img} sizes="(min-width:1024px) 60vw, 100vw" priority />
              )}
            </Link>
            <div className="hero__info">
              <p className="kicker">{kicker}</p>
              <h1 id="hero-title">{heroTitle}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {hero.name}
                {hero.location ? ` · ${hero.location}` : ''}
                {ex?.end && running ? ` · ${d.until} ${fmtDate(locale, ex.end)}` : ''}
              </p>
              <RoomBadges locale={locale} room={hero.room} walls />
              <div className="hero__meta">
                <Link className="link" href={href(hero)}>
                  <span>{d.viewWorks}</span>
                </Link>
              </div>
            </div>
          </section>
        )}

        {(rooms.length > 0 || h.focus.length > 0) && (
          <section aria-labelledby="rooms-title">
            <h2 id="rooms-title" className="kicker section-kicker">
              {d.moreRooms}
            </h2>
            <HangRow prevLabel={d.moreRoomsPrev} nextLabel={d.moreRoomsNext}>
              {rooms.map((a) => (
                <li key={a.slug}>
                  <Link className="hang__item" href={`/${locale}/artists/${a.slug}`}>
                    {a.lead?.img && (
                      <span
                        className="hang__img"
                        style={{ aspectRatio: `${a.lead.img.width} / ${a.lead.img.height}` }}
                      >
                        <Art img={a.lead.img} sizes="320px" />
                      </span>
                    )}
                    <span className="hang__cap">
                      <b>{a.lead?.title}</b>
                      <span className="muted">
                        {a.isNew ? `${d.newArtist} · ` : ''}
                        {a.name}
                      </span>
                    </span>
                  </Link>
                  <RoomBadges locale={locale} room={a.room} />
                </li>
              ))}
              {h.focus.length > 0 && (
                <li>
                  <Link className="spotlight hang__focus" href={`/${locale}/artists?filter=women`}>
                    <span>
                      <span className="spotlight__title">{d.focus}</span>
                      <br />
                      <span className="spotlight__go">
                        <span>{d.discover}</span> →
                      </span>
                    </span>
                  </Link>
                </li>
              )}
            </HangRow>
          </section>
        )}

        {upcoming.length > 0 && (
          <section aria-labelledby="events-title">
            <h2 id="events-title" className="kicker section-kicker">
              {d.upcoming}
            </h2>
            <ul className="events">
              {upcoming.map((e) => {
                const p = dateParts(locale, e.start)
                return (
                  <li key={e.id} className="events__item">
                    <time className="events__date" dateTime={e.start}>
                      <b>{p.day}</b>
                      <span>{p.month}</span>
                    </time>
                    <div>
                      <p style={{ margin: 0 }}>{e.title}</p>
                      <p className="small muted" style={{ margin: 0 }}>
                        {e.place}
                        {e.artistName ? ` · ${e.artistName}` : ''}
                      </p>
                      <CalLink e={e} locale={locale} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      <section className="about">
        <h2 className="kicker">{d.aboutLart}</h2>
        <div>
          {h.about && <p className="lead">{h.about}</p>}
          {h.buildingNote && <p className="muted small">{h.buildingNote}</p>}
          <Link className="link" href={`/${locale}/about`}>
            <span>{locale === 'de' ? 'Mehr zu L’ART' : 'More about L’ART'}</span>
          </Link>
        </div>
      </section>
    </main>
  )
}
