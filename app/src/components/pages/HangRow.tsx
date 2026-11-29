'use client'
import { CaretLeft, CaretRight } from '@phosphor-icons/react/dist/ssr'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

/**
 * Reihe „Weitere Räume“: seitlich verschiebbar (Wischen, Tastatur) und am Computer mit Pfeilen.
 * Die Pfeile erscheinen nur, wenn die Reihe überläuft, und werden am Anfang bzw. Ende gedimmt.
 */
export function HangRow({
  children,
  prevLabel,
  nextLabel,
}: {
  children: ReactNode
  prevLabel: string
  nextLabel: string
}) {
  const ref = useRef<HTMLUListElement>(null)
  const prevBtn = useRef<HTMLButtonElement>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)
  const clicked = useRef<-1 | 1 | 0>(0)
  const [state, setState] = useState({ overflow: false, start: true, end: true })

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    setState({
      overflow: el.scrollWidth > el.clientWidth + 1,
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    })
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    // Bilder laden nach und ändern die Breite der Reihe.
    el.addEventListener('load', update, true)
    return () => {
      el.removeEventListener('scroll', update)
      el.removeEventListener('load', update, true)
      ro.disconnect()
    }
  }, [update])

  // Wird der gedrückte Pfeil am Ende ausgeblendet, springt der Fokus zum Gegenpfeil.
  useEffect(() => {
    if (clicked.current === 1 && state.end) prevBtn.current?.focus()
    if (clicked.current === -1 && state.start) nextBtn.current?.focus()
  }, [state.start, state.end])

  const go = (dir: -1 | 1) => {
    const el = ref.current
    if (!el) return
    clicked.current = dir
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className="hang-wrap">
      {state.overflow && (
        <button
          type="button"
          ref={prevBtn}
          className="hang-arrow hang-arrow--prev"
          aria-label={prevLabel}
          disabled={state.start}
          onClick={() => go(-1)}
        >
          <CaretLeft aria-hidden />
        </button>
      )}
      <ul className="hang" ref={ref}>
        {children}
      </ul>
      {state.overflow && (
        <button
          type="button"
          ref={nextBtn}
          className="hang-arrow hang-arrow--next"
          aria-label={nextLabel}
          disabled={state.end}
          onClick={() => go(1)}
        >
          <CaretRight aria-hidden />
        </button>
      )}
    </div>
  )
}
