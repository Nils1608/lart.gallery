/**
 * Exportiert die Platzhalter-Inhalte für die Demo-Datei (eine einzige HTML-Datei).
 * Aufruf über `pnpm demo` (siehe demo/build.mjs).
 */
import fs from 'node:fs'
import path from 'node:path'

process.env.SERVER_URL = 'https://lart.gallery'

const { getPayload } = await import('payload')
const { default: config } = await import('@payload-config')
const QRCode = (await import('qrcode')).default
const sharp = (await import('sharp')).default
const { roomCore } = await import('@/lib/roomCore')
const { firstImage } = await import('@/lib/data.shared')
const { artistIn, eventIn, exhibitionIn, homeIn } = await import('@/lib/adapt')
const { artistCard } = await import('@/og/card')

const payload = await getPayload({ config })
const OUT = path.resolve('demo/.build')
fs.mkdirSync(OUT, { recursive: true })

// ---------- Dateien einbetten (einmal je Datei, als Daten-URL) ----------
const assets: Record<string, string> = {}
const MEDIA = path.resolve('media')
const DOCS = path.resolve('documents')
async function embedImage(m: any, width: number): Promise<string | null> {
  if (!m || typeof m !== 'object' || !m.filename) return null
  const key = `${m.id}-${width}`
  if (!assets[key]) {
    const buf = await sharp(path.join(MEDIA, m.filename))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
    assets[key] = `data:image/webp;base64,${buf.toString('base64')}`
  }
  return `asset:${key}`
}
function embedFile(d: any): string | null {
  if (!d || typeof d !== 'object' || !d.filename) return null
  const key = `doc-${d.id}`
  if (!assets[key])
    assets[key] =
      `data:${d.mimeType};base64,${fs.readFileSync(path.join(DOCS, d.filename)).toString('base64')}`
  return `asset:${key}`
}
async function img(m: any, alt?: string | null) {
  if (!m || typeof m !== 'object' || !m.width) return null
  const main = await embedImage(m, 1600)
  return {
    src: main!,
    width: m.width,
    height: m.height,
    alt: alt ?? m.alt ?? '',
    webp: `${main} 1600w`,
    avif: '',
    zoom: main!,
    thumb: (await embedImage(m, 400))!,
  }
}

const out: Record<string, any> = { locales: {}, shares: {} }

for (const locale of ['de', 'en'] as const) {
  const artists = (
    await payload.find({
      collection: 'artists',
      locale,
      depth: 4,
      limit: 100,
      sort: 'name',
      where: { _status: { equals: 'published' } },
    })
  ).docs
  const works = (
    await payload.find({
      collection: 'works',
      locale,
      depth: 2,
      limit: 500,
      sort: '-year',
      where: { _status: { equals: 'published' } },
    })
  ).docs
  const series = (await payload.find({ collection: 'series', locale, depth: 0, limit: 200 })).docs
  const events = (
    await payload.find({ collection: 'events', locale, depth: 1, limit: 200, sort: 'start' })
  ).docs
  const exhibitions = (
    await payload.find({
      collection: 'exhibitions',
      locale,
      depth: 1,
      limit: 100,
      sort: '-opening',
    })
  ).docs
  const home = await payload.findGlobal({ slug: 'home', locale, depth: 1 })
  const pages = (await payload.find({ collection: 'pages', locale, limit: 20 })).docs

  const L: any = { artists: [], rooms: {}, events: [], exhibitions: [], pages: {}, home: {} }

  // Alle Bilder der Werke vorab einbetten; die gemeinsamen Umwandler arbeiten danach ohne Wartezeit.
  const embedded = new Map<number, Awaited<ReturnType<typeof img>>>()
  const allWorks = [...works]
  for (const a of artists)
    for (const r of a.room ?? [])
      if (r.blockType === 'werk' && typeof r.work === 'object' && r.work) allWorks.push(r.work)
  for (const w of allWorks) {
    const m = firstImage(w)
    if (m && !embedded.has(m.id)) embedded.set(m.id, await img(m, w.altText))
  }
  const imgFn = (m: any, alt?: string | null) => {
    const e = typeof m === 'object' && m ? embedded.get(m.id) : null
    return e ? { ...e, alt: alt ?? m.alt ?? e.alt } : null
  }

  for (const a of artists) {
    const own = works.filter(
      (w) => (typeof w.artist === 'object' ? w.artist.id : w.artist) === a.id && !w.hidden,
    )
    const ownSeries = series.filter((s) => s.artist === a.id || (s.artist as any)?.id === a.id)
    L.artists.push(artistIn(a, { works: own, series: ownSeries }, imgFn))
    // Raum: Preise mit exportiert, die Demo zeigt sie erst nach „Anmelden" (Umschalter)
    const room = roomCore(locale, a, { signedIn: null, minWallScale: 0.33 })
    if (room) {
      for (const w of Object.values(room.works)) {
        const src = works.find((x) => x.id === w.id)
        w.price =
          src && !src.priceOnRequest && src.availability === 'verfuegbar'
            ? (src.price ?? null)
            : null
      }
      L.rooms[a.slug!] = await embedRoom(a, room, locale)
    }
  }
  L.events = events.map(eventIn)
  L.exhibitions = exhibitions.map(exhibitionIn)
  L.home = homeIn(home)
  for (const p of pages) L.pages[p.slug] = { title: p.title, description: p.description }
  out.locales[locale] = L
}

/** Raum mit eingebetteten Bildern, Videos und Ton. */
async function embedRoom(a: any, room: any, locale: string) {
  const mediaById = new Map<number, any>()
  const docsById = new Map<number, any>()
  for (const entry of a.room ?? []) {
    const w = entry.work
    if (!w || typeof w !== 'object') continue
    for (const wall of w.walls ?? []) {
      for (const m of [wall.image, wall.poster, ...(wall.images ?? [])])
        if (m && typeof m === 'object') mediaById.set(m.id, m)
      if (wall.file && typeof wall.file === 'object') docsById.set(wall.file.id, wall.file)
    }
  }
  const byUrl = (url?: string | null) =>
    [...mediaById.values()].find(
      (m) =>
        url && (m.url === url || Object.values(m.sizes ?? {}).some((s: any) => s?.url === url)),
    )
  const fix = async (i: any) => (i ? img(byUrl(i.src) ?? byUrl(i.zoom), i.alt) : null)
  for (const wall of room.walls) {
    if (wall.kind === 'image') wall.img = await fix(wall.img)
    if (wall.kind === 'group') wall.imgs = await Promise.all(wall.imgs.map(fix))
    if (wall.kind === 'media') {
      wall.poster = await fix(wall.poster)
      const d = [...docsById.values()].find((x) => x.url === wall.src)
      wall.src = d ? embedFile(d) : null
    }
  }
  void locale
  return room
}

// ---------- Teilen: QR-Code und Visitenkarten je Künstler*in ----------
const slugs = out.locales.de.artists.map((a: any) => a.slug)
for (const slug of slugs) {
  const url = `https://lart.gallery/a/${slug}`
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 })
  const png = await QRCode.toBuffer(url, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 1200,
  })
  assets[`qr-svg-${slug}`] = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  assets[`qr-png-${slug}`] = `data:image/png;base64,${png.toString('base64')}`
  for (const f of ['post', 'story'] as const) {
    const res = await artistCard(slug, f)
    const buf = Buffer.from(await res!.arrayBuffer())
    const small = await sharp(buf)
      .png({ compressionLevel: 9, palette: true, quality: 85 })
      .toBuffer()
    assets[`card-${f}-${slug}`] = `data:image/png;base64,${small.toString('base64')}`
  }
  out.shares[slug] = {
    url,
    qrSvg: `asset:qr-svg-${slug}`,
    qrPng: `asset:qr-png-${slug}`,
    post: `asset:card-post-${slug}`,
    story: `asset:card-story-${slug}`,
  }
}

out.assets = assets
fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify(out))
const mb = (fs.statSync(path.join(OUT, 'data.json')).size / 1e6).toFixed(1)
payload.logger.info(`Demo-Daten exportiert (${mb} MB)`)
process.exit(0)
