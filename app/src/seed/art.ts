/**
 * Erzeugt neutrale Platzhalter-Bilder: organische Formen auf Papiergrund, in echten Formaten.
 * Keine echten Werke. Wird nur vom Seed-Skript benutzt.
 */
import sharp from 'sharp'

export type Palette = { ground: string; colors: string[]; blend?: 'multiply' }

export const PALETTES = {
  erde: {
    ground: '#efe8dc',
    colors: ['#5b6b52', '#93a18a', '#c2943f', '#d4a29a', '#3f4434', '#d8b48f'],
  },
  salbei: { ground: '#ebe6dd', colors: ['#9fae8e', '#c8a96a', '#7fa392', '#c9c0ad', '#8f9b7a'] },
  bunt: { ground: '#f6efe4', colors: ['#f3b3b3', '#f2552c', '#1f8fbf', '#f6a56a', '#26292d'] },
  nacht: { ground: '#24272b', colors: ['#c2943f', '#d4a29a', '#7d8f72', '#efe8dc'] },
} satisfies Record<string, Palette>

function rng(seed: number) {
  let s = seed >>> 0
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32
}

/** Geschlossene, weiche Form durch Punkte im Kreis (Catmull-Rom als Bézier). */
function blob(cx: number, cy: number, rx: number, ry: number, r: () => number) {
  const n = 5 + Math.floor(r() * 4)
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r() * 0.4
    const k = 0.65 + r() * 0.5
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]
  })
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n],
      p1 = pts[i],
      p2 = pts[(i + 1) % n],
      p3 = pts[(i + 2) % n]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d + 'Z'
}

export function organicSVG(w: number, h: number, seed: number, p: Palette): string {
  const r = rng(seed)
  const m = Math.min(w, h)
  const shapes: string[] = []
  // Anzahl der Formen wächst mit der Breite, damit Panoramen nicht leer wirken
  const n = Math.round(3 + r() * 3 + Math.max(0, w / h - 1.2) * 2)
  const colors = [...p.colors].sort(() => r() - 0.5)
  for (let i = 0; i < n; i++) {
    const cx =
      w * (0.1 + 0.8 * ((i + r() * 0.8) / n)) * (w > h ? 1 : 0) +
      (w > h ? 0 : w * (0.15 + r() * 0.7))
    const cy = h > w ? h * (0.1 + 0.8 * ((i + r() * 0.8) / n)) : h * (0.2 + r() * 0.6)
    const rx = m * (0.18 + r() * 0.28) * (w > h ? 1.2 : 1)
    const ry = m * (0.16 + r() * 0.28)
    const op = p.blend ? 0.9 : 0.82 + r() * 0.18
    shapes.push(
      `<path d="${blob(cx, cy, rx, ry, r)}" fill="${colors[i % colors.length]}" opacity="${op.toFixed(2)}"/>`,
    )
  }
  if (r() > 0.4) {
    shapes.push(
      `<circle cx="${(w * (0.15 + r() * 0.7)).toFixed(0)}" cy="${(h * (0.12 + r() * 0.3)).toFixed(0)}" r="${(m * (0.07 + r() * 0.08)).toFixed(0)}" fill="${colors[n % colors.length]}"/>`,
    )
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="100%" height="100%" fill="${p.ground}"/>
<g style="mix-blend-mode:${p.blend ?? 'normal'}">${shapes.join('')}</g></svg>`
}

/** Papierstruktur: feines Rauschen, mit sharp erzeugt (schneller als ein SVG-Filter). */
export async function grain(w: number, h: number, seed: number) {
  const len = Math.round(w / 4) * Math.round(h / 4)
  const r = rng(seed)
  const buf = Buffer.alloc(len)
  for (let i = 0; i < len; i++) buf[i] = 118 + Math.floor(r() * 20)
  return sharp(buf, { raw: { width: Math.round(w / 4), height: Math.round(h / 4), channels: 1 } })
    .resize(w, h, { kernel: 'cubic' })
    .png()
    .toBuffer()
}

export async function renderJpeg(path: string, w: number, h: number, seed: number, p: Palette) {
  const base = await sharp(Buffer.from(organicSVG(w, h, seed, p)), { limitInputPixels: false })
    .png()
    .toBuffer()
  await sharp(base, { limitInputPixels: false })
    .composite([{ input: await grain(w, h, seed), blend: 'soft-light' }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path)
}

/** Ausschnitt eines Bildes als „Detail" (vergrößert). */
export async function renderDetail(
  src: string,
  path: string,
  frac: { x: number; y: number; s: number },
) {
  const m = await sharp(src).metadata()
  const w = Math.round(m.width! * frac.s)
  const h = Math.min(m.height!, Math.round(w * 1.25))
  await sharp(src)
    .extract({
      left: Math.round((m.width! - w) * frac.x),
      top: Math.round((m.height! - h) * frac.y),
      width: w,
      height: h,
    })
    .resize({ width: 3000 })
    .jpeg({ quality: 86 })
    .toFile(path)
}
