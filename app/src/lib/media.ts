import type { Media } from '@/payload-types'

export type Img = {
  src: string
  width: number
  height: number
  alt: string
  webp: string
  avif: string
  zoom: string
  thumb: string
}

type Sizes = Record<string, { url?: string | null; width?: number | null } | undefined>

/** Bilddaten für die Seite: WebP/AVIF in mehreren Breiten, große Variante für den Zoom (nicht das Original). */
export function toImg(
  m: Media | number | null | undefined,
  altOverride?: string | null,
): Img | null {
  if (!m || typeof m === 'number' || !m.url || !m.width || !m.height) return null
  const s = (m.sizes ?? {}) as Sizes
  const set = (suffix: string) =>
    ['w480', 'w960', 'w1600']
      .map((k) => s[k + suffix])
      .filter((x): x is { url: string; width: number } => !!x?.url && !!x.width)
      .map((x) => `${x.url} ${x.width}w`)
      .join(', ')
  const largest = s.w1600?.url ?? s.w960?.url ?? m.url
  return {
    src: largest,
    width: m.width,
    height: m.height,
    alt: altOverride ?? m.alt ?? '',
    webp: set('') || `${m.url} ${m.width}w`,
    avif: set('avif'),
    zoom: s.zoom?.url ?? m.url,
    thumb: s.w480?.url ?? m.url,
  }
}
