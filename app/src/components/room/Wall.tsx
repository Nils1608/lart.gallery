'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { Art } from '@/components/site/Art'
import type { Img } from '@/lib/media'

import type { Wall } from './types'

type Size = { w: number; h: number }

/**
 * Skalierende Wand (Konzept „Beliebige Bildformate"):
 * Passt das Werk in den Bildschirm, ist es ganz und ohne Scrollen sichtbar.
 * Würde es unter die Mindestgröße schrumpfen, wird die Wand größer und verschiebbar.
 * Gruppen wachsen immer horizontal. Nichts wird beschnitten oder verzerrt.
 */
export function fitWall(
  ratios: number[],
  gapFrac: number,
  area: Size,
  minScale: number,
  group: boolean,
  /**
   * Zum Vergleich in der Demo (noch nicht entschieden): Einzelwerke werden nur verschiebbar,
   * wenn ihr Format extrem ist (z. B. 2 = ab 2:1 bzw. 1:2). 0 = aus, es gilt nur die Mindestgröße.
   */
  extremeRatio = 0,
) {
  const gaps = Math.max(0, ratios.length - 1) * gapFrac
  const R = ratios.reduce((a, b) => a + b, 0) + gaps // Breite/Höhe der ganzen Wand
  let h = Math.min(area.h, area.w / R)
  let w = h * R
  if (!group && extremeRatio > 0 && R < extremeRatio && R > 1 / extremeRatio) {
    return { w, h, scroll: false }
  }
  if (group) {
    if (h < minScale * area.h) {
      h = minScale * area.h
      w = h * R
    }
  } else if (h < minScale * area.h && R >= 1) {
    h = minScale * area.h
    w = h * R
  } else if (w < minScale * area.w && R < 1) {
    w = minScale * area.w
    h = w / R
  }
  return { w, h, scroll: w > area.w + 1 || h > area.h + 1 }
}

const GAP = 0.04 // Abstand zwischen Gruppenbildern, relativ zur Höhe

export function WallView({
  wall,
  minScale,
  extremeRatio = 0,
  onZoom,
  panLabel,
  onScrollable,
}: {
  wall: Wall
  minScale: number
  extremeRatio?: number
  onZoom: (img: Img) => void
  panLabel: string
  onScrollable: (v: boolean) => void
}) {
  const areaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<Size | null>(null)
  const [hint, setHint] = useState(false)

  const measure = useCallback(() => {
    const el = areaRef.current
    if (!el) return
    const cs = getComputedStyle(el)
    setArea({
      w: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      h: el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom),
    })
  }, [])

  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (areaRef.current) ro.observe(areaRef.current)
    return () => ro.disconnect()
  }, [measure])

  const imgs = wall.kind === 'image' ? [wall.img] : wall.kind === 'group' ? wall.imgs : []
  const ratios = imgs.map((i) => i.width / i.height)
  const fit =
    area && imgs.length
      ? fitWall(ratios, GAP, area, minScale, wall.kind === 'group', extremeRatio)
      : null
  const scroll = !!fit?.scroll

  useEffect(() => {
    onScrollable(scroll)
    if (!scroll) return
    setHint(true)
    const t = setTimeout(() => setHint(false), 2600)
    // Breite Wände starten links, hohe oben (Lesrichtung)
    areaRef.current?.scrollTo({ left: 0, top: 0 })
    return () => clearTimeout(t)
  }, [scroll, wall, onScrollable])

  if (wall.kind === 'text') {
    return (
      <div ref={areaRef} className="wall-area">
        <div className="wall-text">
          <p>{wall.text}</p>
          {wall.cite && <cite>{wall.cite}</cite>}
        </div>
      </div>
    )
  }

  if (wall.kind === 'media') return <MediaWall wall={wall} areaRef={areaRef} />

  const h = fit?.h ?? 0
  return (
    <div className="wall-wrap">
      <div
        ref={areaRef}
        className="wall-area"
        data-scroll={scroll ? 'true' : 'false'}
        {...(scroll ? { tabIndex: 0, role: 'region', 'aria-label': panLabel } : {})}
      >
        {fit && (
          <div
            className="wall-area__inner"
            style={{ width: fit.w, height: h, ['--group-gap' as string]: `${GAP * h}px` }}
          >
            {imgs.map((img, i) => (
              <button
                key={img.src + i}
                type="button"
                className="wall-area__piece wall-shadow"
                style={{ width: h * ratios[i], height: h }}
                onClick={() => onZoom(img)}
                aria-label={img.alt}
              >
                <Art img={img} sizes={`${Math.ceil(h * ratios[i])}px`} priority />
              </button>
            ))}
          </div>
        )}
      </div>
      {scroll && fit && <Minimap areaRef={areaRef} imgs={imgs} ratios={ratios} total={fit} />}
      {scroll && (
        <span className="pan-hint" style={{ opacity: hint ? 1 : 0 }} aria-hidden>
          {panLabel}
        </span>
      )}
    </div>
  )
}

function Minimap({
  areaRef,
  imgs,
  ratios,
  total,
}: {
  areaRef: React.RefObject<HTMLDivElement | null>
  imgs: Img[]
  ratios: number[]
  total: { w: number; h: number }
}) {
  const R = total.w / total.h
  let mh = 52
  let mw = mh * R
  if (mw > 160) {
    mw = 160
    mh = mw / R
  }
  if (mh > 90) {
    mh = 90
    mw = mh * R
  }
  const [vp, setVp] = useState({ l: 0, t: 0, w: 100, h: 100 })
  useEffect(() => {
    const a = areaRef.current
    if (!a) return
    const upd = () =>
      setVp({
        l: (a.scrollLeft / a.scrollWidth) * 100,
        t: (a.scrollTop / a.scrollHeight) * 100,
        w: (a.clientWidth / a.scrollWidth) * 100,
        h: (a.clientHeight / a.scrollHeight) * 100,
      })
    upd()
    a.addEventListener('scroll', upd, { passive: true })
    window.addEventListener('resize', upd)
    return () => {
      a.removeEventListener('scroll', upd)
      window.removeEventListener('resize', upd)
    }
  }, [areaRef, total.w, total.h])

  // Tippen oder Ziehen auf der Mini-Karte springt an diese Stelle
  const jump = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = areaRef.current
    if (!a) return
    const r = e.currentTarget.getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    a.scrollTo({
      left: fx * a.scrollWidth - a.clientWidth / 2,
      top: fy * a.scrollHeight - a.clientHeight / 2,
    })
  }
  return (
    <div
      className="minimap"
      style={{ width: mw + 8, height: mh + 8 }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        jump(e)
      }}
      onPointerMove={(e) => e.buttons && jump(e)}
      aria-hidden
    >
      <div className="minimap__img">
        {imgs.map((img, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={img.thumb}
            alt=""
            style={{ height: '100%', width: `${(ratios[i] / R) * 100}%` }}
          />
        ))}
        <i
          className="minimap__vp"
          style={{ left: `${vp.l}%`, top: `${vp.t}%`, width: `${vp.w}%`, height: `${vp.h}%` }}
        />
      </div>
    </div>
  )
}

function MediaWall({
  wall,
  areaRef,
}: {
  wall: Extract<Wall, { kind: 'media' }>
  areaRef: React.RefObject<HTMLDivElement | null>
}) {
  // Ton und Bewegung starten nie automatisch (Konzept „Barrierefreiheit")
  return (
    <div ref={areaRef} className="wall-area">
      <div className="wall-media">
        {wall.media === 'video' ? (
          wall.embedUrl ? (
            // Kein Autostart; Ton und Bewegung starten nur auf Wunsch der Besucher*in
            <iframe
              src={wall.embedUrl}
              title={wall.title ?? 'Video'}
              loading="lazy"
              allow="fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : wall.src ? (
            <video
              controls
              preload="metadata"
              playsInline
              poster={wall.poster?.src}
              src={wall.src}
            />
          ) : (
            wall.poster && <Art img={wall.poster} />
          )
        ) : (
          <div className="wall-media__audio">
            {wall.poster && <Art img={wall.poster} />}
            {wall.src && <audio controls preload="metadata" src={wall.src} />}
          </div>
        )}
      </div>
    </div>
  )
}
