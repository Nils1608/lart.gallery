/**
 * Demo-Datei: die öffentliche Seite von L'ART als eine einzige HTML-Datei.
 * Nutzt die echten Komponenten für Raum, Blatt, Wand und Teilen; Seiten sind vereinfacht nachgebaut.
 * Nichts wird verschickt: Anmeldung und Anfrage sind simuliert.
 */
import { CalendarPlus } from '@phosphor-icons/react/dist/ssr'
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Room } from '@/components/room/Room'
import { Art } from '@/components/site/Art'
import { Header } from '@/components/site/Header'
import { ReadMore } from '@/components/site/ReadMore'
import { ShareArtist } from '@/components/site/ShareArtist'
import { fmtDate, type Locale, t } from '@/lib/i18n'
import { readSaved, SAVED_EVENT, toggleSaved } from '@/lib/saved'

import { hashPath, hashQuery } from './shims/next-navigation'
import type { CardWork, DArtist, DemoData, DLocale } from './types'

// ---------- Daten laden: eingebettete Dateien als Blob-Adressen ----------
const raw = JSON.parse(document.getElementById('lart-data')!.textContent!) as DemoData & {
  assets: Record<string, string>
}
const urls: Record<string, string> = {}
for (const [k, v] of Object.entries(raw.assets)) {
  const [head, b64] = v.split(',')
  const mime = head.slice(5, head.indexOf(';'))
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  urls[k] = URL.createObjectURL(new Blob([arr], { type: mime }))
}
const resolve = (x: unknown): unknown => {
  if (typeof x === 'string') return x.replace(/asset:([\w-]+)/g, (_, k) => urls[k] ?? '')
  if (Array.isArray(x)) return x.map(resolve)
  if (x && typeof x === 'object')
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, resolve(v)]))
  return x
}
const DATA = resolve({ locales: raw.locales, shares: raw.shares }) as DemoData

// ---------- Simulierte Server-Antworten (nichts verlässt die Datei) ----------
const realFetch = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (u.startsWith('/api/')) {
    await new Promise((r) => setTimeout(r, 500))
    // Anmeldelink „angefordert": in der Demo gilt er kurz danach als geklickt
    if (u.includes('magic-link/request'))
      setTimeout(() => window.dispatchEvent(new Event('demo-signin')), 2500)
    return new Response(JSON.stringify({ ok: true, demo: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  return realFetch(input, init)
}

// ---------- Vergleich der Wand-Regel (noch nicht entschieden) ----------
type Rule = 'half' | 'third' | 'extreme'
const RULES: Record<Rule, { de: string; en: string; minScale: number; extremeRatio: number }> = {
  half: { de: 'Hälfte (jetzt)', en: 'Half (current)', minScale: 0.5, extremeRatio: 0 },
  third: { de: 'Ein Drittel', en: 'One third', minScale: 1 / 3, extremeRatio: 0 },
  extreme: { de: 'Erst ab 2:1', en: 'Only from 2:1', minScale: 0.5, extremeRatio: 2 },
}
const WallRule = createContext<{ rule: Rule; set: (r: Rule) => void }>({
  rule: 'half',
  set: () => {},
})
const readRule = (): Rule => {
  try {
    const v = localStorage.getItem('lart-demo-rule')
    return v === 'third' || v === 'extreme' ? v : 'half'
  } catch {
    return 'half'
  }
}

// ---------- Demo-Anmeldung ----------
const SignIn = createContext<{ on: boolean; set: (v: boolean) => void }>({
  on: false,
  set: () => {},
})

// ---------- Router über #-Adressen ----------
function useRoute() {
  const [r, setR] = useState(() => ({ path: hashPath(), q: hashQuery() }))
  useEffect(() => {
    const on = () => {
      setR({ path: hashPath(), q: hashQuery() })
      if (!location.hash.includes('/works')) window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return r
}

const href = (p: string) => `#${p}`

function App() {
  const [signedIn, setSignedIn] = useState(false)
  const [rule, setRule] = useState<Rule>(readRule)
  const changeRule = (r: Rule) => {
    setRule(r)
    try {
      localStorage.setItem('lart-demo-rule', r)
    } catch {}
  }
  useEffect(() => {
    const on = () => setSignedIn(true)
    window.addEventListener('demo-signin', on)
    return () => window.removeEventListener('demo-signin', on)
  }, [])
  const { path, q } = useRoute()
  const parts = path.split('/').filter(Boolean)
  const locale: Locale = parts[0] === 'en' ? 'en' : 'de'
  const L = DATA.locales[locale]
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  let page: React.ReactNode
  const [, a, slug, w, work] = parts
  if (a === 'artists' && slug && w === 'works')
    page = <RoomPage L={L} locale={locale} slug={slug} work={work} />
  else if (a === 'artists' && slug) page = <Profile L={L} locale={locale} slug={slug} />
  else if (a === 'artists')
    page = <Artists L={L} locale={locale} women={q.get('filter') === 'women'} />
  else if (a === 'exhibitions') page = <Exhibitions L={L} locale={locale} />
  else if (a === 'saved') page = <Saved L={L} locale={locale} />
  else if (a && L.pages[a]) page = <ContentPage p={L.pages[a]} locale={locale} />
  else page = <Home L={L} locale={locale} />

  return (
    <SignIn.Provider value={{ on: signedIn, set: setSignedIn }}>
      <WallRule.Provider value={{ rule, set: changeRule }}>
        <DemoBar locale={locale} />
        {page}
      </WallRule.Provider>
    </SignIn.Provider>
  )
}

function DemoBar({ locale }: { locale: Locale }) {
  const s = useContext(SignIn)
  const r = useContext(WallRule)
  const ref = React.useRef<HTMLDivElement>(null)
  // Leiste bleibt auch im Raum sichtbar: Höhe als CSS-Variable für Abstände
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => document.documentElement.style.setProperty('--demo-h', `${el.offsetHeight}px`)
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const de = locale === 'de'
  return (
    <div className="demo-switch" ref={ref}>
      <span>
        {de
          ? 'Demo · Platzhalter · nichts wird verschickt'
          : 'Demo · placeholders · nothing is sent'}
      </span>
      <label>
        <input type="checkbox" checked={s.on} onChange={(e) => s.set(e.target.checked)} />{' '}
        {de ? 'Angemeldet (Preise)' : 'Signed in (prices)'}
      </label>
      <label>
        {de ? 'Wand verschiebbar:' : 'Movable wall:'}
        <select value={r.rule} onChange={(e) => r.set(e.target.value as Rule)}>
          {(Object.keys(RULES) as Rule[]).map((k) => (
            <option key={k} value={k}>
              {RULES[k][locale]}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Footer({ locale }: { locale: Locale }) {
  const d = t(locale)
  return (
    <footer className="site-footer">
      <span className="site-footer__links">
        <a href={href(`/${locale}/imprint`)}>{d.imprint}</a>
        <a href={href(`/${locale}/privacy`)}>{d.privacy}</a>
        <a href={href(`/${locale}/saved`)}>{d.saved}</a>
      </span>
      <span>© L’ART</span>
    </footer>
  )
}

const artistBy = (L: DLocale, slug: string) => L.artists.find((a) => a.slug === slug)

function Tile({
  w,
  sizes = '50vw',
  className = 'tile',
}: {
  w: CardWork | null
  sizes?: string
  className?: string
}) {
  return <span className={className}>{w?.img && <Art img={w.img} sizes={sizes} />}</span>
}

function CalLink({ e, locale }: { e: DLocale['events'][number]; locale: Locale }) {
  const stamp = (d: string) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    `UID:${e.id}@lart.gallery`,
    `DTSTART:${stamp(e.start)}`,
    ...(e.end ? [`DTEND:${stamp(e.end)}`] : []),
    `SUMMARY:${e.title}`,
    `LOCATION:${e.place}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  return (
    <a
      className="cal-link"
      href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}
      download={`lart-${e.id}.ics`}
    >
      <CalendarPlus className="icon" aria-hidden /> <span>{t(locale).addCal}</span>
    </a>
  )
}

// ---------- Seiten ----------
function Home({ L, locale }: { L: DLocale; locale: Locale }) {
  const d = t(locale)
  const now = Date.now()
  const running = L.exhibitions.find(
    (e) => +new Date(e.opening) <= now && (!e.end || +new Date(e.end) >= now),
  )
  const heroArtist = artistBy(L, running?.artist ?? L.home.spotlight ?? '')
  const kicker = running ? d.nowOnView : d.spotlight
  const heroTitle = running?.title ?? heroArtist?.thresholdTitle ?? heroArtist?.name
  const fresh = L.home.newArtists
    .map((s) => artistBy(L, s))
    .filter(Boolean)
    .slice(0, 2) as DArtist[]
  const upcoming = L.events.filter((e) => +new Date(e.start) > now).slice(0, 2)
  return (
    <>
      <Header locale={locale} />
      <main className="wrap">
        <div className="home">
          {heroArtist && (
            <section className="hero">
              <a
                href={href(`/${locale}/artists/${heroArtist.slug}/works`)}
                className="tile tile--hero"
                aria-label={d.viewWorks}
              >
                {heroArtist.lead?.img && <Art img={heroArtist.lead.img} sizes="60vw" priority />}
              </a>
              <p className="kicker" style={{ marginTop: 'var(--space-3)' }}>
                {kicker}
              </p>
              <h1>{heroTitle}</h1>
              <p className="muted" style={{ margin: 0 }}>
                {heroArtist.name}
                {running?.end ? ` · ${d.until} ${fmtDate(locale, running.end)}` : ''}
              </p>
              <div className="hero__meta">
                <a className="link" href={href(`/${locale}/artists/${heroArtist.slug}/works`)}>
                  <span>{d.viewWorks}</span>
                </a>
              </div>
            </section>
          )}
          <aside className="mosaic">
            {L.home.focus.length > 0 && (
              <a className="spotlight" href={href(`/${locale}/artists?filter=women`)}>
                <span>
                  <span className="spotlight__title">{d.focus}</span>
                  <br />
                  <span className="spotlight__go">
                    <span>{d.discover}</span> →
                  </span>
                </span>
              </a>
            )}
            {fresh.map((a) => (
              <a key={a.slug} className="mtile" href={href(`/${locale}/artists/${a.slug}`)}>
                <Tile w={a.lead} sizes="200px" />
                <span className="small muted">
                  {d.newArtist}: {a.name}
                </span>
              </a>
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
            {L.home.about && <p className="lead">{L.home.about}</p>}
            {L.home.buildingNote && <p className="muted small">{L.home.buildingNote}</p>}
            <a className="link" href={href(`/${locale}/about`)}>
              <span>{d.aboutLart}</span>
            </a>
          </div>
        </section>
      </main>
      <Footer locale={locale} />
    </>
  )
}

function Artists({ L, locale, women }: { L: DLocale; locale: Locale; women: boolean }) {
  const d = t(locale)
  const list = L.artists.filter((a) => !women || a.listedAsWoman)
  return (
    <>
      <Header locale={locale} current="artists" />
      <main className="wrap">
        <h1 className={`page-title${women ? ' serif' : ''}`}>{women ? d.focus : d.artists}</h1>
        <nav className="filters">
          <a
            href={href(`/${locale}/artists`)}
            {...(!women ? { 'aria-current': 'page' as const } : {})}
          >
            {d.all}
          </a>
          <a
            href={href(`/${locale}/artists?filter=women`)}
            {...(women ? { 'aria-current': 'page' as const } : {})}
          >
            {d.women}
          </a>
        </nav>
        <div className="artist-grid">
          {list.map((a) => (
            <a key={a.slug} className="artist-card" href={href(`/${locale}/artists/${a.slug}`)}>
              <Tile w={a.lead} sizes="30vw" />
              <span className="artist-card__name">
                {a.name}
                {a.isNew && <span className="chip">{d.newArtist}</span>}
              </span>
              <span className="small muted">{a.location}</span>
            </a>
          ))}
        </div>
      </main>
      <Footer locale={locale} />
    </>
  )
}

function Profile({ L, locale, slug }: { L: DLocale; locale: Locale; slug: string }) {
  const d = t(locale)
  const a = artistBy(L, slug)
  if (!a) return <Home L={L} locale={locale} />
  const roomHref = href(`/${locale}/artists/${a.slug}/works`)
  const share = DATA.shares[a.slug]
  const now = Date.now()
  const events = L.events.filter((e) => a.events.includes(e.id))
  const upcoming = events.filter((e) => +new Date(e.end ?? e.start) >= now)
  const past = events.filter((e) => +new Date(e.end ?? e.start) < now)
  const bySeries = a.series
    .map((s) => ({ s, ws: a.works.filter((w) => w.series === s.id) }))
    .filter((x) => x.ws.length)
  const single = a.works.filter((w) => !w.series)
  const Card = ({ w }: { w: CardWork }) => (
    <a className="work-card" href={href(`/${locale}/artists/${a.slug}/works/${w.slug}`)}>
      <Tile w={w} sizes="46vw" />
      <span className="label">
        <span className="label__title">{w.title}</span>
        {w.year ? `, ${w.year}` : ''}
      </span>
    </a>
  )
  return (
    <>
      <Header locale={locale} current="artists" />
      <main className="wrap">
        <div className="profile-lead">
          <div>
            <a href={roomHref} className="tile" aria-label={d.viewWorks}>
              {a.lead?.img && <Art img={a.lead.img} sizes="60vw" priority />}
            </a>
            {a.lead && (
              <p className="label" style={{ marginTop: 'var(--space-2)' }}>
                <span className="label__title">{a.lead.title}</span>, {a.lead.rest}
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
            <a className="link" href={roomHref}>
              <span>{d.viewWorks}</span>
            </a>
            {share && (
              <ShareArtist
                url={share.url}
                slug={a.slug}
                name={a.name}
                labels={d.share}
                assets={{
                  qrSvg: share.qrSvg,
                  qrPng: share.qrPng,
                  card: (f) => (f === 'post' ? share.post : share.story),
                }}
              />
            )}
          </div>
        </div>
      </main>
      <nav className="jumpbar">
        <a
          href="#"
          onClick={(e) => (e.preventDefault(), document.getElementById('works')?.scrollIntoView())}
        >
          {d.works}
        </a>
        <a
          href="#"
          onClick={(e) => (e.preventDefault(), document.getElementById('about')?.scrollIntoView())}
        >
          {d.aboutArtist}
        </a>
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
                  <Card key={w.id} w={w} />
                ))}
              </div>
            </div>
          ))}
          {single.length > 0 && (
            <>
              <h2 className="section-label">{d.single}</h2>
              <div className="work-grid">
                {single.map((w) => (
                  <Card key={w.id} w={w} />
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
                          {fmtDate(locale, e.start)} · {e.title}, {e.place}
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
      </main>
      <Footer locale={locale} />
    </>
  )
}

function RoomPage({
  L,
  locale,
  slug,
  work,
}: {
  L: DLocale
  locale: Locale
  slug: string
  work?: string
}) {
  const s = useContext(SignIn)
  const { rule } = useContext(WallRule)
  const base = L.rooms[slug]
  const data = useMemo(() => {
    if (!base) return null
    let startIndex = 0
    if (work) {
      const id = Object.values(base.works).find((w) => w.slug === work)?.id
      const i = base.walls.findIndex((w) => 'work' in w && w.work === id)
      if (i >= 0) startIndex = i
    }
    return {
      ...base,
      locale,
      startIndex,
      showThreshold: !work,
      signedIn: s.on ? { name: 'Demo-Sammlerin', role: 'sammler' } : null,
      minWallScale: RULES[rule].minScale,
      extremeRatio: RULES[rule].extremeRatio,
    }
  }, [base, work, locale, s.on, rule])
  if (!data) return <Home L={L} locale={locale} />
  return <Room key={`${slug}-${work ?? ''}`} data={data} syncUrl={false} />
}

function Exhibitions({ L, locale }: { L: DLocale; locale: Locale }) {
  const d = t(locale)
  const now = Date.now()
  return (
    <>
      <Header locale={locale} current="exhibitions" />
      <main className="wrap">
        <h1 className="page-title">{d.exhibitions}</h1>
        <div className="artist-grid">
          {L.exhibitions.map((e) => {
            const a = artistBy(L, e.artist)
            const running = +new Date(e.opening) <= now && (!e.end || +new Date(e.end) >= now)
            return (
              <a
                key={e.id}
                className="artist-card"
                href={href(`/${locale}/artists/${e.artist}/works`)}
              >
                <Tile w={a?.lead ?? null} sizes="30vw" />
                <span className="kicker" style={{ marginTop: 'var(--space-2)' }}>
                  {running ? d.nowOnView : `${d.opening} ${fmtDate(locale, e.opening)}`}
                </span>
                <span className="serif" style={{ fontSize: 'var(--fs-title)', lineHeight: 1.1 }}>
                  {e.title}
                </span>
                <span className="small muted">{a?.name}</span>
              </a>
            )
          })}
        </div>
        <section className="section">
          <h2 className="section-label">{d.calendar}</h2>
          <ul className="plain-list">
            {L.events
              .filter((e) => +new Date(e.end ?? e.start) >= now)
              .map((e) => (
                <li key={e.id}>
                  <span className="small">
                    {fmtDate(locale, e.start)} · {e.title}, {e.place}
                    {e.artistName ? ` – ${e.artistName}` : ''}
                  </span>
                  <CalLink e={e} locale={locale} />
                </li>
              ))}
          </ul>
        </section>
      </main>
      <Footer locale={locale} />
    </>
  )
}

function Saved({ L, locale }: { L: DLocale; locale: Locale }) {
  const d = t(locale)
  const [ids, setIds] = useState<number[]>(readSaved())
  useEffect(() => {
    const on = () => setIds(readSaved())
    window.addEventListener(SAVED_EVENT, on)
    return () => window.removeEventListener(SAVED_EVENT, on)
  }, [])
  const items = L.artists.flatMap((a) =>
    a.works.filter((w) => ids.includes(w.id)).map((w) => ({ a, w })),
  )
  return (
    <>
      <Header locale={locale} current="saved" />
      <main className="wrap saved-grid">
        <h1 className="page-title">{d.saved}</h1>
        {!items.length && <p className="muted">{d.savedEmpty}</p>}
        <div className="work-grid">
          {items.map(({ a, w }) => (
            <div key={w.id} className="work-card">
              <a href={href(`/${locale}/artists/${a.slug}/works/${w.slug}`)}>
                <Tile w={w} />
              </a>
              <span className="label">
                <span className="label__title">{w.title}</span>
                {w.year ? `, ${w.year}` : ''} · {a.name}
              </span>
              <button
                type="button"
                className="text-button small"
                onClick={() => toggleSaved(w.id)}
                style={{ justifySelf: 'start' }}
              >
                {d.remove}
              </button>
            </div>
          ))}
        </div>
      </main>
      <Footer locale={locale} />
    </>
  )
}

function ContentPage({
  p,
  locale,
}: {
  p: { title: string; description?: string }
  locale: Locale
}) {
  return (
    <>
      <Header locale={locale} current="about" />
      <main className="wrap prose">
        <h1 className="page-title">{p.title}</h1>
        {p.description && <p className="lead">{p.description}</p>}
      </main>
      <Footer locale={locale} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
