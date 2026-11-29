/**
 * Weitere Platzhalter-Stile für die Bandbreite der Darstellung (alle selbst erzeugt, keine echten Werke):
 * Hard-Edge, Tondo, Druckserie, generative Linien, Tusche, Collage, Textil.
 */
import sharp from 'sharp'

import { grain } from './art'

function rng(seed: number) {
  let s = seed >>> 0
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32
}
const svg = (w: number, h: number, body: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`

/** SVG als JPEG, mit Papier- oder Leinwandstruktur. */
export async function renderSvg(
  file: string,
  w: number,
  h: number,
  body: string,
  opts: { grain?: boolean; quality?: number } = {},
) {
  let img = sharp(Buffer.from(body), { limitInputPixels: false }).png()
  if (opts.grain !== false) {
    const base = await img.toBuffer()
    img = sharp(base, { limitInputPixels: false })
      .composite([{ input: await grain(w, h, w + h), blend: 'soft-light' }])
      .png()
  }
  await sharp(await img.toBuffer(), { limitInputPixels: false })
    .jpeg({ quality: opts.quality ?? 84, mozjpeg: true })
    .toFile(file)
}

// ---------- Hard-Edge: klare Flächen in kräftigen Farben ----------
export function hardEdge(w: number, h: number, seed: number) {
  const r = rng(seed)
  const cols = ['#e63b2e', '#f2b705', '#1d4fa3', '#111111', '#f4efe6', '#2f8f5b']
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="#f4efe6"/>`]
  // Raster aus Bändern
  let x = 0
  while (x < w) {
    const bw = w * (0.08 + r() * 0.22)
    const c = cols[Math.floor(r() * cols.length)]
    parts.push(`<rect x="${x}" y="0" width="${bw}" height="${h}" fill="${c}"/>`)
    if (r() > 0.4)
      parts.push(
        `<rect x="${x}" y="${h * (0.2 + r() * 0.5)}" width="${bw}" height="${h * (0.1 + r() * 0.3)}" fill="${cols[Math.floor(r() * cols.length)]}"/>`,
      )
    x += bw
  }
  const cr = Math.min(w, h) * (0.15 + r() * 0.12)
  parts.push(
    `<circle cx="${w * (0.3 + r() * 0.4)}" cy="${h * (0.3 + r() * 0.4)}" r="${cr}" fill="${cols[Math.floor(r() * 4)]}"/>`,
  )
  parts.push(`<rect x="0" y="${h * 0.82}" width="${w}" height="${h * 0.03}" fill="#111"/>`)
  return svg(w, h, parts.join(''))
}

/** Tondo: rundes Bild, fotografiert vor der Wand (das Foto ist rechteckig, das Werk rund). */
export function tondo(size: number, seed: number) {
  const r = rng(seed)
  const c = size / 2
  const R = size * 0.42
  const rings = ['#1d4fa3', '#f2b705', '#e63b2e', '#f4efe6', '#111111']
  let body = `<rect width="${size}" height="${size}" fill="#efede8"/>`
  body += `<circle cx="${c + size * 0.012}" cy="${c + size * 0.02}" r="${R}" fill="rgba(0,0,0,0.16)" filter="url(#blur)"/>`
  body += `<clipPath id="cl"><circle cx="${c}" cy="${c}" r="${R}"/></clipPath><g clip-path="url(#cl)"><rect width="${size}" height="${size}" fill="#f4efe6"/>`
  for (let i = 0; i < 9; i++) {
    const rr = R * (1 - i * 0.1) * (0.9 + r() * 0.1)
    body += `<circle cx="${c + (r() - 0.5) * R * 0.25}" cy="${c + (r() - 0.5) * R * 0.25}" r="${rr}" fill="${rings[i % rings.length]}"/>`
  }
  body += `</g><circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#d9d4cb" stroke-width="${size * 0.004}"/>`
  return svg(
    size,
    size,
    body,
    `<filter id="blur"><feGaussianBlur stdDeviation="${size * 0.012}"/></filter>`,
  )
}

/** Kleiner Siebdruck einer Serie: verschobene Farbschichten, Passerfehler. */
export function print(w: number, h: number, seed: number) {
  const r = rng(seed)
  const inks = ['#e63b2e', '#1d4fa3', '#f2b705', '#2f8f5b', '#ef6fa3']
  const a = inks[Math.floor(r() * inks.length)]
  const b = inks[Math.floor(r() * inks.length)]
  const off = w * 0.015
  const shape = (dx: number, col: string) =>
    `<g style="mix-blend-mode:multiply" opacity="0.92"><rect x="${w * 0.18 + dx}" y="${h * 0.2}" width="${w * 0.64}" height="${h * 0.6}" fill="${col}"/><circle cx="${w * (0.35 + r() * 0.3) + dx}" cy="${h * (0.35 + r() * 0.3)}" r="${w * 0.18}" fill="#f7f3ea"/></g>`
  return svg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="#f7f3ea"/>${shape(0, a)}${shape(off, b)}`,
  )
}

/** Generative Linien auf dunklem Grund (Strömungsfeld). */
export function flowField(
  w: number,
  h: number,
  seed: number,
  palette = ['#f2b705', '#ef6fa3', '#4cc9f0', '#f4efe6'],
) {
  const r = rng(seed)
  const k1 = 1.5 + r() * 2
  const k2 = 1.5 + r() * 2
  const angle = (x: number, y: number) =>
    Math.sin((x / w) * k1 * Math.PI + seed) * 2 + Math.cos((y / h) * k2 * Math.PI) * 2
  const lines: string[] = []
  const n = 900
  const step = Math.min(w, h) * 0.006
  for (let i = 0; i < n; i++) {
    let x = r() * w
    let y = r() * h
    let d = `M${x.toFixed(1)},${y.toFixed(1)}`
    for (let s = 0; s < 60; s++) {
      const a = angle(x, y)
      x += Math.cos(a) * step
      y += Math.sin(a) * step
      d += `L${x.toFixed(1)},${y.toFixed(1)}`
    }
    lines.push(
      `<path d="${d}" stroke="${palette[i % palette.length]}" stroke-width="${(Math.min(w, h) * 0.0014).toFixed(1)}" fill="none" opacity="${(0.35 + r() * 0.6).toFixed(2)}" stroke-linecap="round"/>`,
    )
  }
  return svg(w, h, `<rect width="${w}" height="${h}" fill="#0d0f12"/>${lines.join('')}`)
}

/** Tuschezeichnung: wenige breite Pinselgesten, schwarz auf Papier. */
export function ink(w: number, h: number, seed: number) {
  const r = rng(seed)
  const strokes: string[] = []
  for (let i = 0; i < 4 + Math.floor(r() * 3); i++) {
    const pts = Array.from({ length: 5 }, () => [w * (0.1 + r() * 0.8), h * (0.1 + r() * 0.8)])
    let d = `M${pts[0][0]},${pts[0][1]}`
    for (let j = 1; j < pts.length; j++)
      d += ` Q${pts[j][0] + (r() - 0.5) * w * 0.2},${pts[j][1] + (r() - 0.5) * h * 0.2} ${pts[j][0]},${pts[j][1]}`
    const sw = Math.min(w, h) * (0.008 + r() * 0.05)
    strokes.push(
      `<path d="${d}" stroke="#141414" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${(0.75 + r() * 0.25).toFixed(2)}" filter="url(#rough)"/>`,
    )
  }
  strokes.push(
    `<circle cx="${w * (0.2 + r() * 0.6)}" cy="${h * (0.15 + r() * 0.3)}" r="${Math.min(w, h) * 0.05}" fill="#b3261e"/>`,
  )
  return svg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="#f3efe6"/>${strokes.join('')}`,
    `<filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="${seed % 50}"/><feDisplacementMap in="SourceGraphic" scale="${Math.min(w, h) * 0.012}"/></filter>`,
  )
}

/** Collage: gerissene Papiere mit Schatten, Textzeilen als Streifen. */
export function collage(w: number, h: number, seed: number) {
  const r = rng(seed)
  const papers = ['#e9d8b4', '#c94f3d', '#2d4f7c', '#f4efe6', '#9db4a0', '#1b1b1b', '#e7b6a1']
  const parts: string[] = []
  for (let i = 0; i < 9; i++) {
    const pw = w * (0.18 + r() * 0.35)
    const phh = h * (0.12 + r() * 0.3)
    const x = r() * (w - pw)
    const y = r() * (h - phh)
    const rot = (r() - 0.5) * 18
    const col = papers[Math.floor(r() * papers.length)]
    let lines = ''
    if (col === '#f4efe6' || col === '#e9d8b4')
      for (let l = 0; l < 6; l++)
        lines += `<rect x="${x + pw * 0.08}" y="${y + phh * (0.15 + l * 0.12)}" width="${pw * (0.5 + r() * 0.35)}" height="${phh * 0.035}" fill="#6b6457"/>`
    parts.push(
      `<g transform="rotate(${rot.toFixed(1)} ${x + pw / 2} ${y + phh / 2})" filter="url(#sh)"><rect x="${x}" y="${y}" width="${pw}" height="${phh}" fill="${col}" filter="url(#torn)"/>${lines}</g>`,
    )
  }
  return svg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="#ede6da"/>${parts.join('')}`,
    `<filter id="sh" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="${w * 0.003}" dy="${w * 0.004}" stdDeviation="${w * 0.004}" flood-opacity="0.25"/></filter>
     <filter id="torn"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="${seed % 70}"/><feDisplacementMap in="SourceGraphic" scale="${w * 0.012}"/></filter>`,
  )
}

/** Textil: gewebte Streifen aus vielen Fäden, leicht unregelmäßig. */
export function textile(w: number, h: number, seed: number) {
  const r = rng(seed)
  const yarn = ['#b8452f', '#e3b04b', '#2f4858', '#efe6d2', '#8a9a5b', '#6d2e46']
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="#e8dfcd"/>`]
  // Kettfäden (senkrecht) als feines Raster
  const warp = Math.max(6, Math.round(w / 220))
  for (let x = 0; x < w; x += warp)
    parts.push(
      `<rect x="${x}" y="0" width="${warp * 0.45}" height="${h}" fill="#d8ccb3" opacity="0.6"/>`,
    )
  // Schussbänder (waagerecht) in Farbblöcken mit Zacken
  let y = 0
  while (y < h) {
    const bh = h * (0.015 + r() * 0.07)
    const col = yarn[Math.floor(r() * yarn.length)]
    const teeth = r() > 0.6
    if (teeth) {
      const tw = w / (6 + Math.floor(r() * 10))
      let d = `M0,${y + bh}`
      for (let x = 0; x <= w; x += tw) d += ` L${x + tw / 2},${y} L${x + tw},${y + bh}`
      parts.push(`<path d="${d} Z" fill="${col}"/>`)
    } else parts.push(`<rect x="0" y="${y}" width="${w}" height="${bh}" fill="${col}"/>`)
    // Fadenlinien
    for (let t = y; t < y + bh; t += warp * 0.7)
      parts.push(
        `<rect x="0" y="${t}" width="${w}" height="${warp * 0.12}" fill="#000" opacity="0.08"/>`,
      )
    y += bh
  }
  return svg(
    w,
    h,
    `<g filter="url(#weave)">${parts.join('')}</g>`,
    `<filter id="weave"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.03" numOctaves="2" seed="${seed % 40}"/><feDisplacementMap in="SourceGraphic" scale="${w * 0.006}"/></filter>`,
  )
}
