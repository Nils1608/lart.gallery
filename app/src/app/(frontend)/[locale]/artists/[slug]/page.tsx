import { CalendarPlus, FilePdf } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { Art } from '@/components/site/Art'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'
import { ReadMore } from '@/components/site/ReadMore'
import { ShareArtist } from '@/components/site/ShareArtist'
import { eventsOf, firstImage, getArtist, leadWork, seriesOf, worksOf } from '@/lib/data'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { availabilityText, labelParts } from '@/lib/labels'
import { toImg } from '@/lib/media'
import { absUrl, alternates, JsonLd } from '@/lib/seo'
import { resolveArtistSlug, shortUrl } from '@/lib/share'
import type { Work } from '@/payload-types'

type P = { params: Promise<{ locale: string; slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params
  const a = await getArtist(locale as Locale, slug)
  if (!a) return {}
  // Vorschau beim Teilen eines Links: die digitale Visitenkarte im Querformat
  const image = { url: `/a/${slug}/card.png?format=og`, width: 1200, height: 630, alt: a.name }
  return {
    title: a.name,
    description: a.shortText ?? undefined,
    alternates: alternates(locale as Locale, `/artists/${slug}`),
    openGraph: {
      type: 'profile',
      title: `${a.name} – L'ART`,
      url: `/${locale}/artists/${slug}`,
      images: [image],
    },
    twitter: { card: 'summary_large_image', images: [image.url] },
  }
}

function WorkCard({ w, locale }: { w: Work; locale: Locale }) {
  const img = toImg(firstImage(w), w.altText)
  const l = labelParts(w)
  const artistSlug = typeof w.artist === 'object' ? w.artist.slug : ''
  return (
    <Link className="work-card" href={`/${locale}/artists/${artistSlug}/works/${w.slug}`}>
      <span className="tile">{img && <Art img={img} sizes="(min-width:1024px) 20vw, 46vw" />}</span>
      <span className="label">
        <span className="label__title">{l.title}</span>
        {w.year ? `, ${w.year}` : ''}
      </span>
    </Link>
  )
}

export default async function Profile({ params }: P) {
  const { locale: lp, slug } = await params
  const locale = lp as Locale
  const d = t(locale)
  const a = await getArtist(locale, slug)
  if (!a) {
    const current = await resolveArtistSlug(slug)
    if (current && current !== slug) permanentRedirect(`/${locale}/artists/${current}`)
    notFound()
  }
  const [works, series, events] = await Promise.all([
    worksOf(locale, a.id),
    seriesOf(locale, a.id),
    eventsOf(locale, a.id),
  ])
  const lead = leadWork(a)
  const leadImg = toImg(firstImage(lead), lead?.altText)
  const now = Date.now()
  const upcoming = events.filter((e) => new Date(e.end ?? e.start).getTime() >= now)
  const past = events.filter((e) => new Date(e.end ?? e.start).getTime() < now)
  const bySeries = series
    .map((s) => ({
      s,
      ws: works.filter((w) => (typeof w.series === 'object' ? w.series?.id : w.series) === s.id),
    }))
    .filter((x) => x.ws.length)
  const single = works.filter((w) => !w.series)
  const roomHref = `/${locale}/artists/${a.slug}/works`

  return (
    <>
      <Header locale={locale} current="artists" />
      <main className="wrap">
        {/* Das Werk steht zuerst */}
        <div className="profile-lead">
          <div>
            <Link href={roomHref} className="tile" aria-label={d.viewWorks}>
              {leadImg && <Art img={leadImg} sizes="(min-width:1024px) 60vw, 100vw" priority />}
            </Link>
            {lead && (
              <p className="label" style={{ marginTop: 'var(--space-2)' }}>
                <span className="label__title">{lead.title}</span>, {labelParts(lead).rest}
                <br />
                <span className="label__status">{availabilityText(lead, d)}</span>
              </p>
            )}
          </div>
          <div className="profile-head">
            {typeof a.logo === 'object' && a.logo?.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="profile-logo"
                src={a.logo.sizes?.w480?.url ?? a.logo.url}
                alt={`Logo ${a.name}`}
              />
            )}
            <h1 className="profile-name">{a.name}</h1>
            {a.location && (
              <p className="muted" style={{ margin: 0 }}>
                {d.lives} {a.location}.
              </p>
            )}
            <Link className="link" href={roomHref}>
              <span>{d.viewWorks}</span>
            </Link>
            <ShareArtist url={shortUrl(a.slug!)} slug={a.slug!} name={a.name} labels={d.share} />
          </div>
        </div>
      </main>

      <nav className="jumpbar" aria-label={locale === 'de' ? 'Profil' : 'Profile'}>
        <a href="#works">{d.works}</a>
        <a href="#about">{d.aboutArtist}</a>
        <a href="#contact">{d.contact}</a>
      </nav>

      <main className="wrap">
        <section className="section" id="works">
          {bySeries.map(({ s, ws }) => (
            <div key={s.id} style={{ marginBottom: 'var(--space-6)' }}>
              <h2 className="section-label">
                {s.title} {s.year ? `(${s.year})` : ''}
              </h2>
              {s.intro && <p className="small muted">{s.intro}</p>}
              <div className="work-grid">
                {ws.map((w) => (
                  <WorkCard key={w.id} w={w} locale={locale} />
                ))}
              </div>
            </div>
          ))}
          {single.length > 0 && (
            <>
              <h2 className="section-label">{d.single}</h2>
              <div className="work-grid">
                {single.map((w) => (
                  <WorkCard key={w.id} w={w} locale={locale} />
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
                        <a className="cal-link" href={`/${locale}/calendar/${e.id}.ics`}>
                          <CalendarPlus className="icon" aria-hidden /> <span>{d.addCal}</span>
                        </a>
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
              {typeof a.cv === 'object' && a.cv?.url && (
                <a className="cal-link" href={a.cv.url}>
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
      </main>
      <Footer locale={locale} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: a.name,
          homeLocation: a.location ?? undefined,
          description: a.shortText ?? undefined,
          url: absUrl(`/${locale}/artists/${a.slug}`),
          identifier: shortUrl(a.slug!),
          sameAs: [a.website, ...(a.socials ?? []).map((s) => s.url)].filter(Boolean),
        }}
      />
    </>
  )
}
