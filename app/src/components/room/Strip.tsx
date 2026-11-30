'use client'
import { Play, SpeakerHigh, TextAa } from '@phosphor-icons/react/dist/ssr'
import { useEffect, useRef } from 'react'

import type { Img } from '@/lib/media'

import type { RoomWork, Wall } from './types'

const thumbOf = (w: Wall): Img | null =>
  w.kind === 'image'
    ? w.img
    : w.kind === 'group'
      ? (w.imgs[0] ?? null)
      : w.kind === 'media'
        ? (w.poster ?? null)
        : null

const ROW = 52

/**
 * Werkwechsel mit Miniaturen. Am Handy eine verschiebbare Reihe mit den echten Bildern
 * (Format bleibt erhalten, nichts wird beschnitten), am Computer kleine Balken.
 */
export function Strip({
  walls,
  works,
  idx,
  onGo,
  label,
}: {
  walls: Wall[]
  works: Record<number, RoomWork>
  idx: number
  onGo: (i: number) => void
  label: string
}) {
  const nav = useRef<HTMLElement>(null)
  const cur = useRef<HTMLButtonElement>(null)

  // Das aktuelle Werk liegt möglichst mittig in der Reihe.
  useEffect(() => {
    const n = nav.current
    const b = cur.current
    if (!n || !b || n.scrollWidth <= n.clientWidth) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    n.scrollTo({
      left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2,
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [idx])

  return (
    <nav className="thumbs" aria-label={label} ref={nav}>
      {walls.map((w, i) => {
        const img = thumbOf(w)
        const title = w.work != null ? works[w.work]?.title : undefined
        const Icon = w.kind === 'media' ? (w.media === 'audio' ? SpeakerHigh : Play) : TextAa
        return (
          <button
            key={i}
            ref={i === idx ? cur : undefined}
            type="button"
            onClick={() => onGo(i)}
            aria-current={i === idx ? 'true' : undefined}
            data-text={w.kind === 'text' ? 'true' : undefined}
            aria-label={`${title ? `${title}, ` : ''}${i + 1} / ${walls.length}`}
          >
            <span
              className="thumb__box"
              style={{
                width: `clamp(44px, ${Math.round(ROW * (img ? img.width / img.height : 0.85))}px, 96px)`,
              }}
            >
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={img.thumb}
                  alt=""
                  width={img.width}
                  height={img.height}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <Icon aria-hidden size={22} />
              )}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
