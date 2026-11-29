'use client'
import { CaretLeft, CaretRight, SpeakerHigh, X } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { t } from '@/lib/i18n'
import type { Img } from '@/lib/media'

import { Sheet } from './Sheet'
import type { RoomData } from './types'
import { WallView } from './Wall'

/** syncUrl: Adresse folgt dem Werk (aus in der Demo-Datei, die mit #-Adressen arbeitet). */
export function Room({ data, syncUrl = true }: { data: RoomData; syncUrl?: boolean }) {
  const d = t(data.locale)
  const n = data.walls.length
  const [idx, setIdx] = useState(data.startIndex)
  const [entered, setEntered] = useState(!data.showThreshold)
  const [sheet, setSheet] = useState(false)
  const [zoom, setZoom] = useState<Img | null>(null)
  const [zoomFit, setZoomFit] = useState(true)
  const labelBtn = useRef<HTMLButtonElement>(null)
  const zoomClose = useRef<HTMLButtonElement>(null)
  const zoomOpener = useRef<HTMLElement | null>(null)
  const sheetWasOpen = useRef(false)
  const [scrollable, setScrollable] = useState(false)
  const [swipeHint, setSwipeHint] = useState(false)
  const profile = `/${data.locale}/artists/${data.artist.slug}`

  const wall = data.walls[idx]
  const workId = 'work' in wall ? wall.work : undefined
  const work = workId != null ? data.works[workId] : null

  // Installation: „Installation k/m" und Abschnitt auf dem Fortschrittsbalken
  const inst = useMemo(() => {
    if (!work?.installation) return null
    const ids = data.walls
      .map((w, i) => ('work' in w && w.work === work.id ? i : -1))
      .filter((i) => i >= 0)
    return { k: ids.indexOf(idx) + 1, m: ids.length, first: ids[0], last: ids[ids.length - 1] }
  }, [data.walls, idx, work])

  // Werkzahl und Dauer der Schwelle werden automatisch berechnet
  const meta = useMemo(() => {
    const count = Object.keys(data.works).length
    const media = data.walls.reduce(
      (s, w) => s + (w.kind === 'media' ? (w.durationSeconds ?? 0) : 0),
      0,
    )
    return { count, minutes: Math.max(1, Math.round((n * 25 + media) / 60)) }
  }, [data.walls, data.works, n])

  useEffect(() => {
    if (new URL(location.href).searchParams.get('sheet') === '1') setSheet(true)
  }, [])

  // Adresse folgt dem Werk, damit geteilte Links genau hierher führen
  useEffect(() => {
    if (!entered || !syncUrl) return
    const base = `/${data.locale}/artists/${data.artist.slug}/works`
    const target = work ? `${base}/${work.slug}` : base
    const u = new URL(location.href)
    if (u.pathname.replace(/\/$/, '') !== target)
      history.replaceState(null, '', target + (sheet ? '?sheet=1' : ''))
  }, [work, entered, sheet, data.locale, data.artist.slug, syncUrl])

  const go = useCallback(
    (i: number) =>
      setIdx((cur) => Math.min(n - 1, Math.max(0, i === -1 ? cur - 1 : i === -2 ? cur + 1 : i))),
    [n],
  )

  // Tastatur: Zoom nimmt den Fokus mit hinein und gibt ihn beim Schließen zurück;
  // nach dem Schließen des Werkschilds landet der Fokus wieder auf dem Werkschild-Knopf.
  useEffect(() => {
    if (zoom) {
      zoomOpener.current = document.activeElement as HTMLElement | null
      zoomClose.current?.focus()
    } else if (zoomOpener.current) {
      zoomOpener.current.focus?.()
      zoomOpener.current = null
    }
  }, [zoom])
  useEffect(() => {
    if (sheet) {
      sheetWasOpen.current = true
      return
    }
    if (!sheetWasOpen.current) return
    sheetWasOpen.current = false
    const a = document.activeElement
    if (!a || a === document.body || document.querySelector('.sheet')?.contains(a))
      labelBtn.current?.focus()
  }, [sheet])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return
      if (e.key === 'Escape') {
        if (zoom) setZoom(null)
        else if (sheet) setSheet(false)
        return
      }
      if (!entered || zoom) return
      // Hat die verschiebbare Wand den Fokus, verschieben die Pfeiltasten das Bild.
      if (scrollable && (e.target as HTMLElement)?.classList?.contains('wall-area')) return
      if (e.key === 'ArrowRight' || (e.key === 'ArrowDown' && !scrollable)) go(-2)
      if (e.key === 'ArrowLeft' || (e.key === 'ArrowUp' && !scrollable)) go(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [go, zoom, sheet, entered, scrollable])

  // Handy: nach oben wischen = nächstes Werk (Entwurf, Geste noch OFFEN).
  // In einer verschiebbaren Wand verschiebt Wischen das Bild; Werkwechsel dann per Pfeil.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    // Wischen auf Video- und Audio-Steuerung oder der Mini-Karte ist kein Werkwechsel.
    if ((e.target as HTMLElement).closest('video, audio, .minimap')) {
      touch.current = null
      return
    }
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current
    touch.current = null
    if (!s || scrollable || sheet) return
    const dx = e.changedTouches[0].clientX - s.x
    const dy = e.changedTouches[0].clientY - s.y
    if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) go(dy < 0 ? -2 : -1)
    else if (Math.abs(dx) > 60) go(dx < 0 ? -2 : -1)
  }

  useEffect(() => {
    if (!entered) return
    try {
      if (sessionStorage.getItem('lart-swipe')) return
      sessionStorage.setItem('lart-swipe', '1')
    } catch {}
    setSwipeHint(true)
    const tm = setTimeout(() => setSwipeHint(false), 3200)
    return () => clearTimeout(tm)
  }, [entered])

  const zoomImg = wall.kind === 'image' ? wall.img : wall.kind === 'group' ? wall.imgs[0] : null
  const onScrollable = useCallback((v: boolean) => setScrollable(v), [])

  return (
    <div
      className="room"
      role="dialog"
      aria-modal="true"
      aria-label={data.title}
      data-sheet={sheet ? 'true' : 'false'}
    >
      <div className="room-progress" aria-hidden>
        {inst && (
          <span
            className="room-progress__seg"
            style={{
              left: `${(inst.first / n) * 100}%`,
              width: `${((inst.last - inst.first + 1) / n) * 100}%`,
            }}
          />
        )}
        <div
          className="room-progress__bar"
          style={{ ['--progress' as string]: `${((idx + 1) / n) * 100}%` }}
        />
      </div>

      <div className="room-head">
        <span className="room-head__artist">{data.artist.name}</span>
        <span className="room-head__title">{data.title}</span>
        <span className="room-head__right">
          <span aria-live="polite">
            {idx + 1} / {n}
          </span>
          <Link className="icon-button" href={profile} aria-label={d.close}>
            <X aria-hidden />
          </Link>
        </span>
      </div>

      <div className="stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="stage__side">
          <button
            type="button"
            className="icon-button"
            onClick={() => go(-1)}
            disabled={idx === 0}
            aria-label={d.prev}
          >
            <CaretLeft aria-hidden />
          </button>
        </div>
        <WallView
          key={idx}
          wall={wall}
          minScale={data.minWallScale}
          extremeRatio={data.extremeRatio ?? 0}
          onZoom={(img) => {
            setZoomFit(true)
            setZoom(img)
          }}
          panLabel={d.pan}
          onScrollable={onScrollable}
        />
        <div className="stage__side">
          <button
            type="button"
            className="icon-button"
            onClick={() => go(-2)}
            disabled={idx === n - 1}
            aria-label={d.next}
          >
            <CaretRight aria-hidden />
          </button>
        </div>
        {swipeHint && <span className="swipe-hint">{d.swipeHint} ↑</span>}
      </div>

      <div>
        <div className="room-foot">
          <button
            type="button"
            className="icon-button room-foot__nav"
            onClick={() => go(-1)}
            disabled={idx === 0}
            aria-label={d.prev}
          >
            <CaretLeft aria-hidden />
          </button>
          <div className="room-label label">
            {work ? (
              <button
                ref={labelBtn}
                type="button"
                onClick={() => setSheet((v) => !v)}
                aria-expanded={sheet}
              >
                {inst && (
                  <span className="kicker" style={{ margin: 0 }}>
                    {d.installation} {inst.k}/{inst.m}
                  </span>
                )}
                <span>
                  <span className="label__title">{work.title}</span>
                  {work.rest ? `, ${work.rest}` : ''}
                  {wall.kind === 'image' && wall.detail ? ` · ${d.detail}` : ''}
                </span>
                <span>
                  <span className="label__status">
                    {work.availability === 'verkauft'
                      ? d.sold
                      : work.availability === 'unverkaeuflich'
                        ? d.notForSale
                        : d.available}
                  </span>{' '}
                  · <span className="room-label__more">{sheet ? d.close : d.more}</span>
                </span>
              </button>
            ) : (
              <span style={{ minHeight: 'var(--tap)' }} />
            )}
          </div>
          <button
            type="button"
            className="icon-button room-foot__nav"
            onClick={() => go(-2)}
            disabled={idx === n - 1}
            aria-label={d.next}
          >
            <CaretRight aria-hidden />
          </button>
        </div>
        <nav className="thumbs" aria-label={d.works}>
          {data.walls.map((w, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-current={i === idx ? 'true' : undefined}
              data-text={w.kind === 'text' ? 'true' : undefined}
              aria-label={`${i + 1} / ${n}`}
            />
          ))}
        </nav>
      </div>

      <Sheet
        open={sheet && !!work}
        work={work}
        data={data}
        d={d}
        onClose={() => setSheet(false)}
        onZoom={
          zoomImg
            ? () => {
                setZoomFit(true)
                setZoom(zoomImg)
              }
            : undefined
        }
      />

      {zoom && (
        <div
          className="zoom"
          data-fit={zoomFit ? 'true' : 'false'}
          role="dialog"
          aria-label={d.zoom}
          onClick={() => setZoomFit((v) => !v)}
        >
          {/* Große Variante (etwa 3000 px), nicht das Original */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoom.zoom}
            alt={zoom.alt}
            style={
              zoomFit ? undefined : { width: Math.max(zoom.width, 1600) > 3000 ? 3000 : zoom.width }
            }
          />
          <button
            ref={zoomClose}
            type="button"
            className="icon-button zoom__close"
            onClick={(e) => {
              e.stopPropagation()
              setZoom(null)
            }}
            aria-label={d.close}
          >
            <X aria-hidden />
          </button>
        </div>
      )}

      {!entered && (
        <div className="threshold-layer">
          <div className="threshold-layer__top">
            <span className="kicker" style={{ margin: 0 }}>
              {data.artist.name}
            </span>
            <Link className="icon-button" href={profile} aria-label={d.close}>
              <X aria-hidden />
            </Link>
          </div>
          <div className="threshold">
            <h1 className="threshold__title">{data.title}</h1>
            {data.sentence && <p className="threshold__sentence">{data.sentence}</p>}
            <p className="threshold__meta">
              {d.worksCount(meta.count)} · {d.minutes(meta.minutes)}
              {data.hasSound && (
                <>
                  {' '}
                  · <SpeakerHigh className="icon" aria-hidden /> {d.sound}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            className="link threshold-layer__enter"
            onClick={() => setEntered(true)}
          >
            <span>{data.locale === 'en' ? 'Enter' : d.enter}</span>
          </button>
        </div>
      )}
    </div>
  )
}
