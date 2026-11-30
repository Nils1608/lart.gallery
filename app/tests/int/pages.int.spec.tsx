import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ArtistsPage } from '@/components/pages/Artists'
import { ExhibitionsPage } from '@/components/pages/Exhibitions'
import { HomePage } from '@/components/pages/Home'
import { ProfilePage } from '@/components/pages/Profile'
import { Room } from '@/components/room/Room'
import type { RoomData } from '@/components/room/types'
import type { SiteIn, WorkIn } from '@/lib/viewData'

const img = {
  src: '/a.webp',
  width: 400,
  height: 300,
  alt: 'Bild',
  webp: '/a.webp 400w',
  avif: '',
  zoom: '/a.webp',
  thumb: '/a.webp',
}
const work: WorkIn = {
  id: 1,
  slug: 'w1',
  title: 'Werk Eins',
  year: 2026,
  img,
  rest: '2026 · Öl',
  availability: 'verfuegbar',
}
const day = 864e5
const now = Date.parse('2026-12-01T12:00:00Z')
const iso = (d: number) => new Date(now + d * day).toISOString()
const site: SiteIn = {
  artists: [
    {
      slug: 'a',
      name: 'Künstlerin A',
      isNew: true,
      listedAsWoman: true,
      thresholdTitle: 'Schwelle',
      room: { walls: 8, video: true, sound: false, group: true, installation: false },
      lead: work,
      works: [work],
      series: [],
    },
  ],
  events: [{ id: 5, title: 'Eröffnung', kind: 'eroeffnung', place: 'Halle', start: iso(3) }],
  exhibitions: [{ id: 1, title: 'Erdung', opening: iso(-10), end: iso(30), artist: 'a' }],
  home: { spotlight: 'a', focus: ['a'], newArtists: ['a'], about: 'Über uns' },
}

describe('gemeinsame Seiten-Bausteine (Seite und Demo)', () => {
  it('Start: laufende Ausstellung steht groß, Termine und Über-Text sind da', () => {
    const html = renderToStaticMarkup(<HomePage locale="de" site={site} now={now} />)
    expect(html).toContain('Erdung')
    expect(html).toContain('Jetzt zu sehen')
    expect(html).toContain('/de/artists/a/works')
    expect(html).toContain('Eröffnung')
    expect(html).toContain('Über uns')
  })
  it('Start: Hauptraum zeigt Wände und Badges aus den Raumdaten, nichts Erfundenes', () => {
    const html = renderToStaticMarkup(<HomePage locale="de" site={site} now={now} />)
    expect(html).toContain('8 Wände')
    expect(html).toContain('Video')
    expect(html).toContain('Gruppe')
    expect(html).not.toContain('Ton<')
    expect(html).not.toContain('Min.')
  })
  it('Start: weitere Räume ohne den Hauptraum, Fokus-Karte bleibt', () => {
    const b = {
      ...site.artists[0],
      slug: 'b',
      name: 'Künstler B',
      room: { walls: 2, video: false, sound: true, group: false, installation: true },
    }
    const s = { ...site, artists: [...site.artists, b], home: { ...site.home, newArtists: ['a', 'b'] } }
    const html = renderToStaticMarkup(<HomePage locale="de" site={s} now={now} />)
    expect(html).toContain('Weitere Räume')
    expect(html).toContain('class="hang"')
    expect(html).toContain('/de/artists/b')
    expect(html).not.toContain('href="/de/artists/a"')
    expect(html).toContain('Künstlerinnen im Fokus')
    expect(html).toContain('Ton')
    expect(html).toContain('Installation')
  })
  it('Start: ohne laufende Ausstellung gilt das Spotlight', () => {
    const s = { ...site, exhibitions: [] }
    const html = renderToStaticMarkup(<HomePage locale="en" site={s} now={now} />)
    expect(html).toContain('Schwelle')
  })
  it('Liste: Filter „Fokus" zeigt nur gelistete Künstlerinnen', () => {
    const other = { ...site.artists[0], slug: 'b', name: 'Künstler B', listedAsWoman: false }
    const html = renderToStaticMarkup(
      <ArtistsPage locale="de" artists={[...site.artists, other]} women />,
    )
    expect(html).toContain('Künstlerin A')
    expect(html).not.toContain('Künstler B')
  })
  it('Ausstellungen: Kalender enthält den Termin mit Kalender-Link', () => {
    const html = renderToStaticMarkup(<ExhibitionsPage locale="de" site={site} now={now} />)
    expect(html).toContain('/de/calendar/5.ics')
  })
  it('Profil: Werk, Kontakt und Teilen sind da', () => {
    const html = renderToStaticMarkup(
      <ProfilePage
        locale="de"
        artist={site.artists[0]}
        events={site.events}
        share={{ url: 'https://lart.gallery/a/a' }}
        now={now}
      />,
    )
    expect(html).toContain('Werk Eins')
    expect(html).toContain('lart.gallery/a/a')
    expect(html).toContain('id="contact"')
    // genau ein Hauptbereich (Barrierefreiheit)
    expect(html.match(/<main/g)).toHaveLength(1)
  })
  it('Klassennamen der Startseite stoßen nicht mit denen des Raums zusammen', () => {
    // Fehler vom 29.11.2026: Eine Startseiten-Klasse hieß wie die Raumbühne und leerte alle Bildwände.
    const roomClasses = new Set<string>()
    for (const f of ['Room.tsx', 'Wall.tsx', 'Sheet.tsx'])
      for (const m of readFileSync(`src/components/room/${f}`, 'utf8').matchAll(/className="([^"]+)"/g))
        m[1].split(/\s+/).forEach((c) => roomClasses.add(c))
    const html = renderToStaticMarkup(<HomePage locale="de" site={site} now={now} />)
    const used = new Set(
      [...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)),
    )
    // Gemeinsame Grundklassen (base.css) dürfen beide nutzen.
    const shared = new Set(['kicker', 'muted', 'link', 'small', 'icon', 'label', 'lead'])
    const clash = [...used].filter((c) => roomClasses.has(c) && !shared.has(c))
    expect(clash).toEqual([])
  })
  it('Raum: Werkwechsel per Miniatur: eine Schaltfläche je Wand mit Bild und Namen (Wischen allein reicht nicht, WCAG 2.5.1)', () => {
    const wall = (i: number): RoomData['walls'][number] => ({ kind: 'image', work: i, img })
    const data: RoomData = {
      locale: 'de',
      artist: { name: 'Künstlerin A', slug: 'a' },
      title: 'Erdung',
      hasSound: false,
      walls: [wall(1), wall(2)],
      works: {
        1: { id: 1, slug: 'w1', title: 'Eins', rest: '', availability: 'verfuegbar', priceOnRequest: false, price: null, installation: false },
        2: { id: 2, slug: 'w2', title: 'Zwei', rest: '', availability: 'verfuegbar', priceOnRequest: false, price: null, installation: false },
      },
      minWallScale: 0.33,
      signedIn: null,
      startIndex: 0,
      showThreshold: false,
    }
    const html = renderToStaticMarkup(<Room data={data} syncUrl={false} />)
    expect(html.match(/<nav class="thumbs"/g)?.length).toBe(1)
    expect(html.match(/class="thumb__box"/g)?.length).toBe(2)
    expect(html).toContain('aria-label="Eins, 1 / 2"')
    expect(html).toContain('aria-label="Zwei, 2 / 2"')
    expect(html).toContain('aria-current="true"')
  })
  it('Raum: verkauftes Werk trägt die Kennzeichnung VERKAUFT (Punkt plus Wort), verfügbares nicht', () => {
    const wall = (i: number): RoomData['walls'][number] => ({ kind: 'image', work: i, img })
    const mk = (availability: 'verkauft' | 'verfuegbar'): RoomData => ({
      locale: 'de',
      artist: { name: 'Künstlerin A', slug: 'a' },
      title: 'Erdung',
      hasSound: false,
      walls: [wall(1)],
      works: {
        1: { id: 1, slug: 'w1', title: 'Eins', rest: '', availability, priceOnRequest: false, price: null, installation: false },
      },
      minWallScale: 0.33,
      signedIn: null,
      startIndex: 0,
      showThreshold: false,
    })
    const sold = renderToStaticMarkup(<Room data={mk('verkauft')} syncUrl={false} />)
    expect(sold).toContain('label__status label__status--sold')
    expect(sold).toContain('verkauft')
    const free = renderToStaticMarkup(<Room data={mk('verfuegbar')} syncUrl={false} />)
    expect(free).not.toContain('label__status--sold')
  })
})
