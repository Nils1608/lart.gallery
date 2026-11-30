'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'

import { type Locale, t } from '@/lib/i18n'

export type SavedItem = {
  id: number
  slug: string
  title: string
  year?: number
  artist: { name: string; slug: string }
  thumb?: string
  alt?: string
  availability?: 'verfuegbar' | 'verkauft' | 'unverkaeuflich' | string
}

/** Die gemerkten Werke (Anzeige). Woher sie kommen, entscheidet die Seite (Gerät) oder die Demo. */
export function SavedGrid({
  locale,
  items,
  onRemove,
  gone = 0,
  onRemoveGone,
}: {
  locale: Locale
  items: SavedItem[]
  onRemove: (id: number) => void
  /** Anzahl gemerkter Werke, die gerade nicht sichtbar sind (verborgen oder entfernt) */
  gone?: number
  onRemoveGone?: () => void
}) {
  const d = t(locale)
  const root = useRef<HTMLDivElement>(null)
  const empty = useRef<HTMLParagraphElement>(null)
  // Nach dem Entfernen bleibt der Fokus in der Liste (sonst springt die Tastatur an den Seitenanfang)
  const focusAfter = useRef<number | null>(null)
  useEffect(() => {
    const at = focusAfter.current
    if (at === null) return
    focusAfter.current = null
    const buttons = root.current?.querySelectorAll<HTMLButtonElement>('button[data-remove]')
    if (buttons?.length) buttons[Math.min(at, buttons.length - 1)].focus()
    else empty.current?.focus()
  }, [items])

  if (!items.length && !gone)
    return (
      <p className="muted" tabIndex={-1} ref={empty}>
        {d.savedEmpty}
      </p>
    )
  return (
    <div ref={root}>
      {gone > 0 && (
        <p className="note small" role="status">
          {d.savedGone(gone)}{' '}
          {onRemoveGone && (
            <button type="button" className="text-button" onClick={onRemoveGone}>
              {d.removeGone}
            </button>
          )}
        </p>
      )}
      {!items.length && (
        <p className="muted" tabIndex={-1} ref={empty}>
          {d.savedEmpty}
        </p>
      )}
      <div className="work-grid">
        {items.map((w, i) => (
          <div key={w.id} className="work-card">
            <Link href={`/${locale}/artists/${w.artist.slug}/works/${w.slug}`} className="tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {w.thumb && <img src={w.thumb} alt={w.alt ?? ''} />}
            </Link>
            <span className="label">
              <span className="label__title">{w.title}</span>
              {w.year ? `, ${w.year}` : ''} · {w.artist.name}
              {w.availability === 'verkauft' && (
                <>
                  {' · '}
                  <span className="label__status label__status--sold">{d.sold}</span>
                </>
              )}
            </span>
            <button
              type="button"
              data-remove
              className="text-button small"
              aria-label={`${d.remove}: ${w.title}`}
              onClick={() => {
                focusAfter.current = i
                onRemove(w.id)
              }}
              style={{ justifySelf: 'start' }}
            >
              {d.remove}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
