/**
 * Demo-Datei: die öffentliche Seite von L'ART als eine einzige HTML-Datei.
 * Nutzt dieselben Bausteine wie die echte Seite (components/pages, components/room, components/site).
 * Nur Daten, Router, Fuß und die Umschalter oben sind Demo.
 * Nichts wird verschickt: Anmeldung und Anfrage sind simuliert.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { ArtistsPage } from '@/components/pages/Artists'
import { ContentPage } from '@/components/pages/Content'
import { ExhibitionsPage } from '@/components/pages/Exhibitions'
import { HomePage } from '@/components/pages/Home'
import { ProfilePage } from '@/components/pages/Profile'
import { SavedGrid, type SavedItem } from '@/components/pages/SavedGrid'
import { Room } from '@/components/room/Room'
import { Header } from '@/components/site/Header'
import { type Locale, t } from '@/lib/i18n'
import { readSaved, SAVED_EVENT, toggleSaved } from '@/lib/saved'
import { artistBy } from '@/lib/viewData'

import { DemoArtistArea, DemoEditWork } from './ArtistArea'
import { hashPath, hashQuery } from './shims/next-navigation'
import type { DemoData, DLocale } from './types'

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
type Rule = 'third' | 'half' | 'extreme'
const RULES: Record<Rule, { de: string; en: string; minScale: number; extremeRatio: number }> = {
  third: { de: '⅓ (neu)', en: '⅓ (new)', minScale: 0.33, extremeRatio: 0 },
  half: { de: '½ (bisher)', en: '½ (before)', minScale: 0.5, extremeRatio: 0 },
  extreme: { de: 'erst ab 2:1', en: 'only from 2:1', minScale: 0.5, extremeRatio: 2 },
}
const WallRule = createContext<{ rule: Rule; set: (r: Rule) => void }>({
  rule: 'third',
  set: () => {},
})
const readRule = (): Rule => {
  try {
    const v = localStorage.getItem('lart-demo-rule')
    return v === 'half' || v === 'extreme' ? v : 'third'
  } catch {
    return 'third'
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

  const now = Date.now()
  const chrome = (
    current: React.ComponentProps<typeof Header>['current'],
    body: React.ReactNode,
  ) => (
    <>
      <Header locale={locale} current={current} />
      {body}
      <Footer locale={locale} />
    </>
  )
  let page: React.ReactNode
  const [, a, slug, w, work] = parts
  const artist = artistBy(L, slug)
  const share = slug ? DATA.shares[slug] : undefined
  if (a === 'artists' && slug && w === 'works' && L.rooms[slug])
    page = <RoomPage L={L} locale={locale} slug={slug} work={work} />
  else if (a === 'artists' && artist && share)
    page = chrome(
      'artists',
      <ProfilePage
        locale={locale}
        artist={artist}
        events={L.events.filter((e) => e.artist === artist.slug)}
        share={{
          url: share.url,
          assets: {
            qrSvg: share.qrSvg,
            qrPng: share.qrPng,
            card: (f) => (f === 'post' ? share.post : share.story),
          },
        }}
        now={now}
      />,
    )
  else if (a === 'artists' && !slug)
    page = chrome(
      'artists',
      <ArtistsPage locale={locale} artists={L.artists} women={q.get('filter') === 'women'} />,
    )
  else if (a === 'exhibitions')
    page = chrome('exhibitions', <ExhibitionsPage locale={locale} site={L} now={now} />)
  else if (a === 'saved') page = chrome('saved', <SavedPage L={L} locale={locale} />)
  else if (a === 'kuenstler' && slug === 'werk' && w)
    page = chrome(
      undefined,
      <DemoEditWork L={L} locale={locale} id={Number(w)} signedIn={signedIn} />,
    )
  else if (a === 'kuenstler')
    page = chrome(undefined, <DemoArtistArea L={L} locale={locale} signedIn={signedIn} />)
  else if (a && L.pages[a])
    page = chrome(
      a === 'about' ? 'about' : undefined,
      <ContentPage title={L.pages[a].title} description={L.pages[a].description} />,
    )
  else page = chrome(undefined, <HomePage locale={locale} site={L} now={now} />)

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
    <div className="demo-switch" ref={ref} role="region" aria-label="Demo">
      <span
        className="demo-switch__note"
        title={de ? 'Platzhalter, nichts wird verschickt' : 'Placeholders, nothing is sent'}
      >
        Demo
        <span className="demo-switch__long">
          {de ? ' · Platzhalter · nichts wird verschickt' : ' · placeholders · nothing is sent'}
        </span>
      </span>
      <label>
        <input type="checkbox" checked={s.on} onChange={(e) => s.set(e.target.checked)} />
        {de ? 'Angemeldet' : 'Signed in'}
        <span className="demo-switch__long">{de ? ' (Preise)' : ' (prices)'}</span>
      </label>
      <label>
        {de ? 'Wand:' : 'Wall:'}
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
        <a href={href(`/${locale}/kuenstler`)}>{d.artistArea.title}</a>
      </span>
      <span>© L’ART</span>
    </footer>
  )
}

const now = () => Date.now()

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
      signedIn: s.on ? { name: 'Demo-Sammlerin', role: 'sammler', needsProfile: true } : null,
      minWallScale: RULES[rule].minScale,
      extremeRatio: RULES[rule].extremeRatio,
    }
  }, [base, work, locale, s.on, rule])
  if (!data) return null
  return <Room key={`${slug}-${work ?? ''}`} data={data} syncUrl={false} />
}

function SavedPage({ L, locale }: { L: DLocale; locale: Locale }) {
  const [ids, setIds] = useState<number[]>(readSaved())
  useEffect(() => {
    const on = () => setIds(readSaved())
    window.addEventListener(SAVED_EVENT, on)
    return () => window.removeEventListener(SAVED_EVENT, on)
  }, [])
  const items: SavedItem[] = L.artists.flatMap((a) =>
    a.works
      .filter((w) => ids.includes(w.id))
      .map((w) => ({
        id: w.id,
        slug: w.slug,
        title: w.title,
        year: w.year,
        artist: { name: a.name, slug: a.slug },
        thumb: w.img?.thumb,
        alt: w.img?.alt,
      })),
  )
  return (
    <main className="wrap saved-grid">
      <h1 className="page-title">{t(locale).saved}</h1>
      <SavedGrid locale={locale} items={items} onRemove={toggleSaved} />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
