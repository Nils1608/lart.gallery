/**
 * Füllt die Datenbank mit NEUTRALEN PLATZHALTERN (erfundene Künstler*innen, erzeugte Bilder),
 * damit die Seite realitätsnah zu sehen ist. Ersetzt alle Inhalte, nicht die Konten.
 *   pnpm seed
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import type { Payload } from 'payload'
import { getPayload } from 'payload'

import config from '@payload-config'

import { PALETTES, renderDetail, renderJpeg } from './art'

const payload: Payload = await getPayload({ config })
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lart-seed-'))
const day = 24 * 3600 * 1000
const iso = (d: number) => new Date(Date.now() + d * day).toISOString()

for (const c of [
  'works',
  'series',
  'exhibitions',
  'events',
  'inquiries',
  'pages',
  'tags',
  'artists',
  'media',
  'documents',
] as const) {
  await payload.delete({ collection: c, where: { id: { exists: true } }, overrideAccess: true })
}

let seedNo = 1
async function img(
  name: string,
  w: number,
  h: number,
  pal: keyof typeof PALETTES,
  alt: [string, string],
) {
  const file = path.join(tmp, `${name}.jpg`)
  await renderJpeg(file, w, h, seedNo++ * 7919, PALETTES[pal])
  return media(file, alt)
}
async function media(file: string, alt: [string, string]) {
  const doc = await payload.create({
    collection: 'media',
    data: { alt: alt[0], credit: 'Platzhalter' },
    filePath: file,
    locale: 'de',
  })
  await payload.update({ collection: 'media', id: doc.id, data: { alt: alt[1] }, locale: 'en' })
  return doc
}
async function detail(
  of: string,
  name: string,
  frac: { x: number; y: number; s: number },
  alt: [string, string],
) {
  const src = path.join(tmp, `${of}.jpg`)
  const file = path.join(tmp, `${name}.jpg`)
  await renderDetail(src, file, frac)
  return media(file, alt)
}

type L = [string, string]
async function bi<
  T extends 'artists' | 'works' | 'series' | 'exhibitions' | 'events' | 'pages' | 'tags',
>(collection: T, de: Record<string, unknown>, en: Record<string, unknown>) {
  const doc = await payload.create({
    collection,
    data: de as never,
    locale: 'de',
    overrideAccess: true,
  })
  await payload.update({
    collection,
    id: doc.id,
    data: en as never,
    locale: 'en',
    overrideAccess: true,
  })
  return doc as unknown as { id: number }
}

async function work(
  artist: number,
  base: Record<string, unknown>,
  t: { material: L; text: L; alt: L; curator?: L },
  walls: Record<string, unknown>[],
  wallsEn?: Record<string, unknown>[],
) {
  return bi(
    'works',
    {
      artist,
      ...base,
      material: t.material[0],
      text: t.text[0],
      altText: t.alt[0],
      curatorNotes: t.curator?.[0],
      walls,
      _status: 'published',
    },
    {
      material: t.material[1],
      text: t.text[1],
      altText: t.alt[1],
      curatorNotes: t.curator?.[1],
      ...(wallsEn ? { walls: wallsEn } : {}),
    },
  )
}

const PH: L = ['[Platzhalter] ', '[Placeholder] ']
const ph = (de: string, en: string): L => [PH[0] + de, PH[1] + en]

// ---------- Schlagworte ----------
for (const [de, en, slug] of [
  ['Malerei', 'Painting', 'painting'],
  ['Installation', 'Installation', 'installation'],
  ['Fotografie', 'Photography', 'photography'],
  ['Video und Ton', 'Video and sound', 'video-sound'],
])
  await bi('tags', { name: de, slug }, { name: en })

const ASSETS = path.resolve(process.cwd(), 'src/seed/assets')
async function asset(file: string, alt: L, credit = 'Platzhalter') {
  const doc = await payload.create({
    collection: 'media',
    data: { alt: alt[0], credit },
    filePath: path.join(ASSETS, file),
    locale: 'de',
  })
  await payload.update({ collection: 'media', id: doc.id, data: { alt: alt[1] }, locale: 'en' })
  fs.copyFileSync(path.join(ASSETS, file), path.join(tmp, file))
  return doc
}
async function file(name: string, title: string) {
  return payload.create({
    collection: 'documents',
    data: { title, public: true },
    filePath: path.join(ASSETS, name),
    overrideAccess: true,
  })
}

// ---------- Künstlerin A: Malerei ----------
const A = await bi(
  'artists',
  {
    name: 'Künstlerin A',
    slug: 'artist-a',
    listedAsWoman: true,
    location: 'Frankfurt am Main',
    quote: ph('Ein Satz der Künstlerin über ihre Arbeit.', '')[0],
    shortText: ph(
      'Kurztext über die Künstlerin, höchstens etwa 150 Wörter: Herkunft, Haltung, Material. Sie schreibt ihn selbst, lart.gallery lektoriert gemeinsam mit ihr.',
      '',
    )[0],
    longText: ph('Längerer Text, der über „Weiterlesen" aufklappt.', '')[0],
    bio: ph('Studium der Freien Kunst. Ausstellungen in Frankfurt, Leipzig und Wien.', '')[0],
    awards: ph('Stipendium einer Stiftung, Ankauf einer städtischen Sammlung.', '')[0],
    threshold: {
      title: 'Erdung',
      sentence: ph('Malerei über Formen, die sich berühren, ohne sich zu decken.', '')[0],
    },
    _status: 'published',
  },
  {
    location: 'Frankfurt am Main',
    quote: ph('', 'One sentence by the artist about her work.')[1],
    shortText: ph(
      '',
      'Short text about the artist, about 150 words at most: background, stance, material. Written by herself and edited together with lart.gallery.',
    )[1],
    longText: ph('', 'Longer text that opens with “Read more”.')[1],
    bio: ph('', 'Studied fine art. Exhibitions in Frankfurt, Leipzig and Vienna.')[1],
    awards: ph('', 'Foundation grant, acquired by a municipal collection.')[1],
    threshold: {
      title: 'Grounding',
      sentence: ph('', 'Paintings about shapes that touch without covering each other.')[1],
    },
  },
)
const sA = await bi(
  'series',
  {
    artist: A.id,
    title: 'Erdung',
    year: '2026',
    intro: ph('Ein Satz zur Werkreihe.', '')[0],
    _status: 'published',
  },
  { intro: ph('', 'One sentence introducing the series.')[1] },
)

const a1 = await img(
  'a1',
  3000,
  3900,
  'erde',
  ph(
    'Hochformat: rosa, ockerfarbene und grüne Formen auf hellem Grund, ein goldener Kreis.',
    'Portrait format: pink, ochre and green shapes on a light ground, a golden circle.',
  ),
)
const a2 = await img(
  'a2',
  6400,
  1500,
  'salbei',
  ph(
    'Sehr breites Bild: eine Reihe grüner und sandfarbener Formen.',
    'Very wide picture: a row of green and sand-coloured shapes.',
  ),
)
const a3 = [
  await img(
    'a3a',
    2400,
    3000,
    'erde',
    ph('Erste Tafel einer dreiteiligen Gruppe.', 'First panel of a group of three.'),
  ),
  await img('a3b', 2400, 3000, 'erde', ph('Zweite Tafel.', 'Second panel.')),
  await img('a3c', 2400, 3000, 'erde', ph('Dritte Tafel.', 'Third panel.')),
]
const a4 = await img(
  'a4',
  4200,
  3100,
  'salbei',
  ph(
    'Querformat mit weichen Formen in Salbei und Ocker.',
    'Landscape format with soft shapes in sage and ochre.',
  ),
)
const a4d = await detail(
  'a4',
  'a4d',
  { x: 0.45, y: 0.45, s: 0.32 },
  ph('Detail: Rand zweier Formen.', 'Detail: edge of two shapes.'),
)
const a5 = await img(
  'a5',
  1400,
  5200,
  'nacht',
  ph('Sehr schmales, hohes Bild auf dunklem Grund.', 'Very narrow, tall picture on a dark ground.'),
)

const material = (de: string, en: string): L => [de, en]
const wA1 = await work(
  A.id,
  { title: 'Erdung I', year: 2026, dimensions: '190 × 146 cm', series: sA.id, price: 6800 },
  {
    material: material('Öl auf Leinen', 'Oil on linen'),
    text: ph('Zwei Sätze der Künstlerin zum Werk.', 'Two sentences by the artist about the work.'),
    alt: ph(
      'Hochformat: rosa, ockerfarbene und grüne Formen auf hellem Grund, ein goldener Kreis.',
      'Portrait format: pink, ochre and green shapes on a light ground, a golden circle.',
    ),
  },
  [{ blockType: 'einzelwerk', image: a1.id }],
)
const wA2 = await work(
  A.id,
  { title: 'Ufer', year: 2025, dimensions: '80 × 340 cm', price: 9500 },
  {
    material: material('Acryl auf Baumwolle', 'Acrylic on cotton'),
    text: ph(
      'Ein sehr breites Format. Auf dem Handy wird die Wand größer und lässt sich verschieben.',
      'A very wide format. On a phone the wall grows and can be moved.',
    ),
    alt: ph(
      'Sehr breites Bild: eine Reihe grüner und sandfarbener Formen.',
      'Very wide picture: a row of green and sand-coloured shapes.',
    ),
  },
  [{ blockType: 'einzelwerk', image: a2.id }],
)
const wA3 = await work(
  A.id,
  {
    title: 'Drei Tafeln',
    year: 2026,
    dimensions: 'je 60 × 48 cm',
    series: sA.id,
    priceOnRequest: true,
  },
  {
    material: material('Öl auf Holz', 'Oil on wood'),
    text: ph('Drei Tafeln, die zusammen gehängt werden.', 'Three panels hung together.'),
    alt: ph('Drei Tafeln nebeneinander in Erdtönen.', 'Three panels side by side in earth tones.'),
  },
  [{ blockType: 'gruppe', images: a3.map((m) => m.id) }],
)
const wA4 = await work(
  A.id,
  {
    title: 'Salbei',
    year: 2024,
    dimensions: '120 × 162 cm',
    availability: 'verkauft',
    price: 5200,
  },
  {
    material: material('Öl auf Leinen', 'Oil on linen'),
    text: ph(
      'Verkaufte Werke bleiben sichtbar, ohne Preis.',
      'Sold works stay visible, without a price.',
    ),
    alt: ph(
      'Querformat mit weichen Formen in Salbei und Ocker.',
      'Landscape format with soft shapes in sage and ochre.',
    ),
  },
  [
    { blockType: 'einzelwerk', image: a4.id },
    { blockType: 'detail', image: a4d.id },
  ],
)
const wA5 = await work(
  A.id,
  { title: 'Säule', year: 2025, dimensions: '210 × 56 cm', availability: 'unverkaeuflich' },
  {
    material: material('Pigment auf Papier', 'Pigment on paper'),
    text: ph('Ein sehr hohes Format.', 'A very tall format.'),
    alt: ph(
      'Sehr schmales, hohes Bild auf dunklem Grund.',
      'Very narrow, tall picture on a dark ground.',
    ),
  },
  [{ blockType: 'einzelwerk', image: a5.id }],
)

await payload.update({
  collection: 'artists',
  id: A.id,
  locale: 'de',
  data: {
    room: [
      {
        blockType: 'texttafel',
        kind: 'saaltext',
        text: ph(
          'Saaltext: zwei, drei Sätze, die den Raum öffnen, ohne die Werke zu erklären.',
          '',
        )[0],
      },
      { blockType: 'werk', work: wA1.id },
      { blockType: 'werk', work: wA2.id },
      { blockType: 'werk', work: wA3.id },
      { blockType: 'werk', work: wA4.id },
      {
        blockType: 'texttafel',
        kind: 'zitat',
        text: ph('Ein Zitat der Künstlerin.', '')[0],
        attribution: 'Künstlerin A',
      },
      { blockType: 'werk', work: wA5.id },
    ],
  },
})
const roomA = (await payload.findByID({ collection: 'artists', id: A.id, locale: 'de', depth: 0 }))
  .room!
await payload.update({
  collection: 'artists',
  id: A.id,
  locale: 'en',
  data: {
    room: roomA.map((r) =>
      r.blockType === 'texttafel'
        ? {
            ...r,
            text:
              r.kind === 'zitat'
                ? ph('', 'A quote by the artist.')[1]
                : ph(
                    '',
                    'Room text: two or three sentences that open the room without explaining the works.',
                  )[1],
          }
        : r,
    ),
  },
})

// ---------- Künstler B: Farbe, Zeichnung, Ton ----------
const B = await bi(
  'artists',
  {
    name: 'Künstler B',
    slug: 'artist-b',
    isNew: true,
    location: 'Leipzig',
    shortText: ph('Kurztext über den Künstler.', '')[0],
    bio: ph('Studium der Grafik und Malerei.', '')[0],
    threshold: {
      title: 'Laut',
      sentence: ph('Farbe, eine Zeichnung und eine Tonarbeit. Am besten mit Kopfhörern.', '')[0],
    },
    _status: 'published',
  },
  {
    location: 'Leipzig',
    shortText: ph('', 'Short text about the artist.')[1],
    bio: ph('', 'Studied graphic art and painting.')[1],
    threshold: {
      title: 'Loud',
      sentence: ph('', 'Colour, a drawing and a sound piece. Best with headphones.')[1],
    },
  },
)
const bLogo = await asset(
  'logo-studio-b.png',
  ph(
    'Logo von Künstler B: Kreis mit kleinem b und Schriftzug Studio B.',
    'Logo of artist B: circle with a small b and the words Studio B.',
  ),
)
await payload.update({ collection: 'artists', id: B.id, data: { logo: bLogo.id } })
const b1 = await img(
  'b1',
  3000,
  3000,
  'bunt',
  ph(
    'Quadrat: rote, rosa und blaue Formen, ein dunkler Kern.',
    'Square: red, pink and blue shapes, a dark core.',
  ),
)
const b2 = await img(
  'b2',
  4500,
  3000,
  'bunt',
  ph('Querformat in Orange, Rosa und Blau.', 'Landscape format in orange, pink and blue.'),
)
const b3 = await asset(
  'zeichnung-pixabay-pheladii.jpg',
  ph(
    'Zeichnung: Frau im Profil, weiße Linien auf schwarzem Grund.',
    'Drawing: woman in profile, white lines on black.',
  ),
  'pheladii / Pixabay (Platzhalter)',
)
const b4 = await img(
  'b4',
  3200,
  1800,
  'nacht',
  ph('Standbild zur Tonarbeit.', 'Still for the sound piece.'),
)
const audio = await file('ton.m4a', 'Tonspur (Platzhalter)')
const wB1 = await work(
  B.id,
  { title: 'Kern', year: 2026, dimensions: '120 × 120 cm', price: 3400 },
  {
    material: material('Acryl auf Leinwand', 'Acrylic on canvas'),
    text: ph('Text zum Werk.', 'Text on the work.'),
    alt: ph(
      'Quadrat: rote, rosa und blaue Formen, ein dunkler Kern.',
      'Square: red, pink and blue shapes, a dark core.',
    ),
  },
  [{ blockType: 'einzelwerk', image: b1.id }],
)
const wB2 = await work(
  B.id,
  {
    title: 'Druck',
    year: 2026,
    dimensions: '70 × 105 cm',
    edition: 'Edition 5 + 2 AP',
    price: 900,
  },
  {
    material: material('Siebdruck', 'Screen print'),
    text: ph(
      'Bei Auflagen steht die Edition im Werkschild.',
      'For editions the edition is on the label.',
    ),
    alt: ph('Querformat in Orange, Rosa und Blau.', 'Landscape format in orange, pink and blue.'),
  },
  [{ blockType: 'einzelwerk', image: b2.id }],
)
const wB3 = await work(
  B.id,
  { title: 'Profil', year: 2025, dimensions: '42 × 30 cm', price: 700 },
  {
    material: material('Tusche auf Karton', 'Ink on card'),
    text: ph(
      'Das Foto ist kleiner als 3000 Pixel. Im Redaktionsbereich steht deshalb ein Hinweis.',
      'The photo is smaller than 3000 pixels, so the editorial area shows a note.',
    ),
    alt: ph(
      'Zeichnung: Frau im Profil, weiße Linien auf schwarzem Grund.',
      'Drawing: woman in profile, white lines on black.',
    ),
  },
  [{ blockType: 'einzelwerk', image: b3.id }],
)
const wB4 = await work(
  B.id,
  { title: 'Brummen', year: 2025, duration: '0:40 min', priceOnRequest: true },
  {
    material: material('Tonarbeit, Stereo', 'Sound piece, stereo'),
    text: ph('Ton startet nie von selbst.', 'Sound never starts by itself.'),
    alt: ph('Standbild zur Tonarbeit.', 'Still for the sound piece.'),
  },
  [{ blockType: 'medien', kind: 'audio', durationSeconds: 40, poster: b4.id, file: audio.id }],
)
await payload.update({
  collection: 'artists',
  id: B.id,
  data: {
    room: [
      { blockType: 'werk', work: wB1.id },
      { blockType: 'werk', work: wB2.id },
      { blockType: 'werk', work: wB3.id },
      { blockType: 'werk', work: wB4.id },
    ],
  },
})

// ---------- Künstlerin C: Skulptur (3D-Modell) als Installation, Zeichnungen ----------
const C = await bi(
  'artists',
  {
    name: 'Künstlerin C',
    slug: 'artist-c',
    isNew: true,
    listedAsWoman: true,
    location: 'Wien',
    shortText: ph('Kurztext über die Künstlerin.', '')[0],
    bio: ph('Studium der Bildhauerei.', '')[0],
    threshold: { title: 'Gewicht', sentence: ph('Eine Skulptur und zwei Zeichnungen.', '')[0] },
    _status: 'published',
  },
  {
    location: 'Vienna',
    shortText: ph('', 'Short text about the artist.')[1],
    bio: ph('', 'Studied sculpture.')[1],
    threshold: { title: 'Weight', sentence: ph('', 'One sculpture and two drawings.')[1] },
  },
)
const c1 = await asset(
  'sculpture-front.jpg',
  ph(
    'Skulptur auf weißem Sockel: drei gestapelte Körper in Grün, Gold und Rosa.',
    'Sculpture on a white plinth: three stacked bodies in green, gold and pink.',
  ),
)
const c2 = await asset(
  'sculpture-side.jpg',
  ph('Dieselbe Skulptur von der Seite.', 'The same sculpture from the side.'),
)
const c3 = await asset(
  'sculpture-detail.jpg',
  ph('Detail: die goldene Mitte mit Spiegelungen.', 'Detail: the golden middle with reflections.'),
)
const video = await file('sculpture-turn.mp4', 'Drehung (Platzhalter)')
const c4 = await img(
  'c4',
  3600,
  2700,
  'salbei',
  ph('Zeichnung im Querformat.', 'Landscape drawing.'),
)
const c5 = await img('c5', 2800, 3500, 'erde', ph('Zeichnung im Hochformat.', 'Portrait drawing.'))
const wC1 = await work(
  C.id,
  { title: 'Gewicht', year: 2026, dimensions: '96 × 70 × 64 cm', installation: true, price: 12000 },
  {
    material: material(
      'Bronze, patiniert, Gips, Holzsockel',
      'Bronze, patinated, plaster, wooden plinth',
    ),
    text: ph('Drei Körper, die sich gegenseitig halten.', 'Three bodies holding each other.'),
    alt: ph(
      'Skulptur auf weißem Sockel: drei gestapelte Körper in Grün, Gold und Rosa.',
      'Sculpture on a white plinth: three stacked bodies in green, gold and pink.',
    ),
    curator: ph(
      'Sockel 140 × 140 cm, Gewicht ca. 80 kg, Aufbau einen Tag, Licht von oben.',
      'Plinth 140 × 140 cm, about 80 kg, one day to install, light from above.',
    ),
  },
  [
    { blockType: 'einzelwerk', image: c1.id },
    { blockType: 'detail', image: c2.id },
    { blockType: 'detail', image: c3.id },
    { blockType: 'medien', kind: 'video', durationSeconds: 6, poster: c1.id, file: video.id },
    { blockType: 'text', text: ph('Die Skulptur wird für jeden Ort neu ausgerichtet.', '')[0] },
  ],
  [
    { blockType: 'einzelwerk', image: c1.id },
    { blockType: 'detail', image: c2.id },
    { blockType: 'detail', image: c3.id },
    { blockType: 'medien', kind: 'video', durationSeconds: 6, poster: c1.id, file: video.id },
    { blockType: 'text', text: ph('', 'The sculpture is aligned anew for every place.')[1] },
  ],
)
const wC2 = await work(
  C.id,
  { title: 'Linie', year: 2025, dimensions: '50 × 70 cm', price: 900 },
  {
    material: material('Gouache auf Papier', 'Gouache on paper'),
    text: ph('Text zum Werk.', 'Text on the work.'),
    alt: ph('Zeichnung im Querformat.', 'Landscape drawing.'),
  },
  [{ blockType: 'einzelwerk', image: c4.id }],
)
const wC3 = await work(
  C.id,
  { title: 'Stand', year: 2025, dimensions: '70 × 50 cm', price: 900 },
  {
    material: material('Gouache auf Papier', 'Gouache on paper'),
    text: ph('Text zum Werk.', 'Text on the work.'),
    alt: ph('Zeichnung im Hochformat.', 'Portrait drawing.'),
  },
  [{ blockType: 'einzelwerk', image: c5.id }],
)
await payload.update({
  collection: 'artists',
  id: C.id,
  data: {
    room: [
      { blockType: 'werk', work: wC1.id },
      { blockType: 'werk', work: wC2.id },
      { blockType: 'werk', work: wC3.id },
    ],
  },
})

// ---------- Fotografin D: Fotografie und Video (3D-Renderings als Platzhalter) ----------
const D = await bi(
  'artists',
  {
    name: 'Fotografin D',
    slug: 'artist-d',
    isNew: true,
    listedAsWoman: true,
    location: 'Berlin',
    shortText: ph('Kurztext über die Fotografin.', '')[0],
    bio: ph('Studium der Fotografie.', '')[0],
    threshold: {
      title: 'Mittag',
      sentence: ph('Fotografien und ein Video über Licht auf Architektur.', '')[0],
    },
    _status: 'published',
  },
  {
    location: 'Berlin',
    shortText: ph('', 'Short text about the photographer.')[1],
    bio: ph('', 'Studied photography.')[1],
    threshold: {
      title: 'Noon',
      sentence: ph('', 'Photographs and a video about light on architecture.')[1],
    },
  },
)
const d1 = await asset(
  'foto-arkade.jpg',
  ph(
    'Arkade mit hellen Pfeilern vor einer Wand in Terrakotta, lange Schatten.',
    'Arcade with light pillars in front of a terracotta wall, long shadows.',
  ),
)
const d2 = await asset(
  'foto-treppe.jpg',
  ph(
    'Schwarz-weiß: Betontreppe, halb im Schatten.',
    'Black and white: concrete stairs, half in shadow.',
  ),
)
const d3 = await asset(
  'foto-becken.jpg',
  ph('Blaues Becken mit weißen Kanten, Mittagslicht.', 'Blue pool with white edges, midday light.'),
)
const d4 = await asset(
  'foto-arkade-panorama.jpg',
  ph('Panorama: Pfeilerreihe frontal.', 'Panorama: row of pillars, frontal.'),
)
const d5 = await asset(
  'video-arkade-still.jpg',
  ph(
    'Standbild aus dem Video: Licht wandert über die Arkade.',
    'Still from the video: light moving across the arcade.',
  ),
)
const dVideo = await file('video-arkade.mp4', 'Video (Platzhalter)')
const sD = await bi(
  'series',
  {
    artist: D.id,
    title: 'Mittag',
    year: '2026',
    intro: ph('Ein Satz zur Werkreihe.', '')[0],
    _status: 'published',
  },
  { intro: ph('', 'One sentence introducing the series.')[1] },
)
const photo = (de: string, en: string): L => [de, en]
const wD1 = await work(
  D.id,
  {
    title: 'Arkade',
    year: 2026,
    dimensions: '80 × 120 cm',
    edition: 'Edition 5 + 2 AP',
    series: sD.id,
    price: 2400,
  },
  {
    material: photo('Pigmentdruck auf Baryt', 'Pigment print on baryta'),
    text: ph(
      'Bei Fotografien steht die Auflage im Werkschild.',
      'For photographs the edition is on the label.',
    ),
    alt: ph(
      'Arkade mit hellen Pfeilern vor einer Wand in Terrakotta, lange Schatten.',
      'Arcade with light pillars in front of a terracotta wall, long shadows.',
    ),
  },
  [{ blockType: 'einzelwerk', image: d1.id }],
)
const wD2 = await work(
  D.id,
  {
    title: 'Treppe',
    year: 2026,
    dimensions: '100 × 80 cm',
    edition: 'Edition 3 + 1 AP',
    series: sD.id,
    price: 2800,
  },
  {
    material: photo('Silbergelatineabzug', 'Gelatin silver print'),
    text: ph('Text zum Werk.', 'Text on the work.'),
    alt: ph(
      'Schwarz-weiß: Betontreppe, halb im Schatten.',
      'Black and white: concrete stairs, half in shadow.',
    ),
  },
  [{ blockType: 'einzelwerk', image: d2.id }],
)
const wD3 = await work(
  D.id,
  {
    title: 'Becken',
    year: 2025,
    dimensions: '90 × 90 cm',
    edition: 'Edition 5 + 2 AP',
    availability: 'verkauft',
    price: 2200,
  },
  {
    material: photo('Pigmentdruck', 'Pigment print'),
    text: ph(
      'Verkaufte Werke bleiben sichtbar, ohne Preis.',
      'Sold works stay visible, without a price.',
    ),
    alt: ph(
      'Blaues Becken mit weißen Kanten, Mittagslicht.',
      'Blue pool with white edges, midday light.',
    ),
  },
  [{ blockType: 'einzelwerk', image: d3.id }],
)
const wD4 = await work(
  D.id,
  {
    title: 'Reihe',
    year: 2026,
    dimensions: '50 × 167 cm',
    edition: 'Edition 3 + 1 AP',
    series: sD.id,
    price: 3200,
  },
  {
    material: photo('Pigmentdruck', 'Pigment print'),
    text: ph(
      'Ein Panorama: auf dem Handy verschiebbar, mit Mini-Karte.',
      'A panorama: movable on a phone, with a minimap.',
    ),
    alt: ph('Panorama: Pfeilerreihe frontal.', 'Panorama: row of pillars, frontal.'),
  },
  [{ blockType: 'einzelwerk', image: d4.id }],
)
const wD5 = await work(
  D.id,
  {
    title: 'Licht wandert',
    year: 2026,
    duration: '0:12 min, Loop',
    edition: 'Edition 3 + 1 AP',
    priceOnRequest: true,
  },
  {
    material: photo('HD-Video, Farbe, ohne Ton', 'HD video, colour, silent'),
    text: ph(
      'Videoarbeit: Das Licht wandert einmal über den Tag. Startet nie von selbst.',
      'Video work: the light moves across one day. Never starts by itself.',
    ),
    alt: ph(
      'Standbild aus dem Video: Licht wandert über die Arkade.',
      'Still from the video: light moving across the arcade.',
    ),
  },
  [
    {
      blockType: 'medien',
      kind: 'video',
      durationSeconds: 12,
      poster: d5.id,
      file: dVideo.id,
      withSound: false,
    },
  ],
)
await payload.update({
  collection: 'artists',
  id: D.id,
  locale: 'de',
  data: {
    room: [
      {
        blockType: 'texttafel',
        kind: 'saaltext',
        text: ph('Saaltext zur Serie: zwei, drei Sätze.', '')[0],
      },
      ...[wD1, wD2, wD3, wD4, wD5].map((w) => ({ blockType: 'werk' as const, work: w.id })),
    ],
  },
})
const roomD = (await payload.findByID({ collection: 'artists', id: D.id, locale: 'de', depth: 0 }))
  .room!
await payload.update({
  collection: 'artists',
  id: D.id,
  locale: 'en',
  data: {
    room: roomD.map((r) =>
      r.blockType === 'texttafel'
        ? { ...r, text: ph('', 'Room text on the series: two or three sentences.')[1] }
        : r,
    ),
  },
})

// ---------- Ausstellung, Termine ----------
await bi(
  'exhibitions',
  {
    artist: A.id,
    title: 'Schichten',
    opening: iso(-14),
    end: iso(60),
    curatorialText: ph('Kuratorischer Text zur Ausstellung.', '')[0],
  },
  { title: 'Layers', curatorialText: ph('', 'Curatorial text on the exhibition.')[1] },
)
await bi(
  'events',
  {
    artist: C.id,
    title: 'Einzelausstellung',
    kind: 'ausstellung',
    place: '[Ort], Wien',
    link: 'https://example.org',
    start: iso(21),
    end: iso(70),
  },
  { title: 'Solo show' },
)
await bi(
  'events',
  {
    artist: A.id,
    title: 'Gruppenausstellung',
    kind: 'ausstellung',
    place: '[Ort], Leipzig',
    start: iso(-200),
    end: iso(-150),
    highlight: true,
  },
  { title: 'Group show' },
)

// ---------- Startseite, Seiten ----------
await payload.updateGlobal({
  slug: 'home',
  locale: 'de',
  data: {
    spotlight: B.id,
    focus: [A.id, C.id, D.id],
    newArtists: [D.id, C.id],
    about: ph(
      "L'ART ist eine digitale Galerie für unabhängige Künstler*innen. Sammler*innen, Kurator*innen und Institutionen sehen hier Werke und fragen direkt an. Auf der Seite wird nichts verkauft.",
      '',
    )[0],
    buildingNote: ph('Wir fangen gerade erst an. Weitere Positionen folgen.', '')[0],
    _status: 'published',
  },
})
await payload.updateGlobal({
  slug: 'home',
  locale: 'en',
  data: {
    about: ph(
      '',
      "L'ART is a digital gallery for independent artists. Collectors, curators and institutions view works here and inquire directly. Nothing is sold on the site.",
    )[1],
    buildingNote: ph('', 'We’re just getting started. More positions will follow.')[1],
    _status: 'published',
  },
})
for (const [slug, kind, de, en] of [
  ['about', 'ueber', 'Über', 'About'],
  ['imprint', 'recht', 'Impressum', 'Imprint'],
  ['privacy', 'recht', 'Datenschutz', 'Privacy'],
] as const) {
  await bi(
    'pages',
    { slug, kind, title: de, description: ph(`Seite „${de}".`, '')[0], _status: 'published' },
    { title: en, description: ph('', `Page “${en}”.`)[1] },
  )
}

fs.rmSync(tmp, { recursive: true, force: true })
payload.logger.info('Platzhalter angelegt.')
process.exit(0)
