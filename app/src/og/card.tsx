import fs from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import sharp from 'sharp'

import { firstImage, leadWork, payloadClient } from '@/lib/data'
import { qrSvg, shortUrl } from '@/lib/share'
import type { Media } from '@/payload-types'

export const FORMATS = {
  post: { w: 1080, h: 1350 }, // Instagram-Beitrag 4:5
  story: { w: 1080, h: 1920 }, // Story 9:16
  og: { w: 1200, h: 630 }, // Vorschau beim Teilen eines Links
} as const
export type Format = keyof typeof FORMATS

const INK = '#26292D'
const ACCENT = '#F58220'
const WALL = '#f4f2ee'

const font = (f: string) => fs.readFile(path.join(process.cwd(), 'src/og/fonts', f))

/** Bild als Daten-URL, vorher verkleinert (die Karte braucht kein Original). Gibt auch das Seitenverhältnis zurück. */
async function dataUrl(m: Media | null | undefined, width: number) {
  if (!m?.filename) return null
  const payload = await payloadClient()
  let buf: Buffer | null = null
  const local = path.join(process.cwd(), 'media', m.filename)
  try {
    buf = await fs.readFile(local)
  } catch {
    // Bilder im S3-Speicher: über die eigene Adresse holen
    const base = (payload.config.serverURL || 'http://localhost:3000').replace(/\/$/, '')
    const res = await fetch(base + m.url)
    if (res.ok) buf = Buffer.from(await res.arrayBuffer())
  }
  if (!buf) return null
  const out = await sharp(buf)
    .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true })
  return {
    src: `data:image/png;base64,${out.data.toString('base64')}`,
    w: out.info.width,
    h: out.info.height,
  }
}

/** Fläche, in die das Werk ganz hineinpasst – nie beschnitten, nie verzerrt. */
const contain = (iw: number, ih: number, bw: number, bh: number) => {
  const s = Math.min(bw / iw, bh / ih)
  return { width: Math.round(iw * s), height: Math.round(ih * s) }
}

export async function artistCard(slug: string, format: Format) {
  const payload = await payloadClient()
  const a = (
    await payload.find({
      collection: 'artists',
      depth: 4,
      limit: 1,
      where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    })
  ).docs[0]
  if (!a) return null
  const { w, h } = FORMATS[format]
  const work = leadWork(a)
  const [art, logo, qr, fonts] = await Promise.all([
    dataUrl(firstImage(work), 1400),
    dataUrl(typeof a.logo === 'object' ? a.logo : null, 400),
    qrSvg(shortUrl(slug)),
    Promise.all(
      [
        'space-grotesk-latin-400-normal.woff',
        'space-grotesk-latin-500-normal.woff',
        'space-grotesk-latin-700-normal.woff',
        'instrument-serif-latin-400-normal.woff',
      ].map(font),
    ),
  ])
  const qrSrc = `data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`
  const url = shortUrl(slug).replace(/^https?:\/\//, '')
  const og = format === 'og'
  const pad = og ? 48 : 72

  // Aufteilung: Werkfläche oben (bzw. links bei og), Schild unten (bzw. rechts)
  const story = format === 'story'
  const artBox = og ? { w: 600, h } : { w: w, h: story ? 1000 : 760 }
  const inner = contain(art?.w ?? 1, art?.h ?? 1, artBox.w * 0.72, artBox.h * 0.74)
  const qrSize = og ? 150 : 210

  const Wordmark = (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          fontFamily: 'SG',
          fontWeight: 700,
          fontSize: og ? 34 : 40,
          color: '#000',
          letterSpacing: 0.4,
        }}
      >
        L’ART
      </div>
      <div style={{ width: og ? 48 : 58, height: 5, background: ACCENT, marginTop: 4 }} />
    </div>
  )

  const Label = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: og ? 10 : 14, flex: 1 }}>
      {logo && (
        <img
          src={logo.src}
          width={contain(logo.w, logo.h, og ? 200 : 260, og ? 56 : 72).width}
          height={contain(logo.w, logo.h, og ? 200 : 260, og ? 56 : 72).height}
          style={{ objectFit: 'contain', marginBottom: 6 }}
        />
      )}
      <div
        style={{
          fontFamily: 'SG',
          fontWeight: 500,
          fontSize: og ? 44 : 56,
          lineHeight: 1.05,
          textTransform: 'uppercase',
          color: INK,
        }}
      >
        {a.name}
      </div>
      {a.location && (
        <div style={{ fontFamily: 'SG', fontSize: og ? 22 : 28, color: '#5f6166' }}>
          {a.location}
        </div>
      )}
      {a.threshold?.title && (
        <div
          style={{ fontFamily: 'IS', fontSize: og ? 34 : 44, color: INK, marginTop: og ? 4 : 10 }}
        >
          {a.threshold.title}
        </div>
      )}
      <div style={{ display: 'flex', marginTop: og ? 14 : 22 }}>
        <div
          style={{
            fontFamily: 'SG',
            fontWeight: 500,
            fontSize: og ? 24 : 30,
            color: INK,
            borderBottom: `4px solid ${ACCENT}`,
            paddingBottom: 4,
          }}
        >
          {url}
        </div>
      </div>
    </div>
  )

  const element = og ? (
    <div style={{ width: w, height: h, display: 'flex', background: '#fff' }}>
      <div
        style={{
          width: artBox.w,
          height: h,
          background: WALL,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {art && <img src={art.src} width={inner.width} height={inner.height} />}
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: pad,
        }}
      >
        {Wordmark}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24 }}>
          {Label}
          <img src={qrSrc} width={qrSize} height={qrSize} />
        </div>
      </div>
    </div>
  ) : (
    <div
      style={{ width: w, height: h, display: 'flex', flexDirection: 'column', background: '#fff' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          padding: `${story ? 200 : pad}px ${pad}px 40px`,
        }}
      >
        {Wordmark}
        <div style={{ fontFamily: 'SG', fontSize: 26, color: '#5f6166', marginTop: 8 }}>
          lart.gallery
        </div>
      </div>
      <div
        style={{
          height: artBox.h,
          background: WALL,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {art && (
          <img
            src={art.src}
            width={inner.width}
            height={inner.height}
            style={{ boxShadow: '0 10px 40px rgba(0,0,0,0.08)' }}
          />
        )}
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: story ? 'flex-start' : 'flex-end',
          gap: 40,
          padding: `48px ${pad}px ${story ? 260 : pad}px`,
        }}
      >
        {Label}
        <img src={qrSrc} width={qrSize} height={qrSize} />
      </div>
    </div>
  )

  return new ImageResponse(element, {
    width: w,
    height: h,
    fonts: [
      { name: 'SG', data: fonts[0], weight: 400 },
      { name: 'SG', data: fonts[1], weight: 500 },
      { name: 'SG', data: fonts[2], weight: 700 },
      { name: 'IS', data: fonts[3], weight: 400 },
    ],
    headers: { 'cache-control': 'public, max-age=600' },
  })
}
