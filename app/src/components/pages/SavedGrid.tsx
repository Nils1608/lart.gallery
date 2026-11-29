'use client'

import Link from 'next/link'

import { type Locale, t } from '@/lib/i18n'

export type SavedItem = {
  id: number
  slug: string
  title: string
  year?: number
  artist: { name: string; slug: string }
  thumb?: string
  alt?: string
}

/** Die gemerkten Werke (Anzeige). Woher sie kommen, entscheidet die Seite (Gerät) oder die Demo. */
export function SavedGrid({
  locale,
  items,
  onRemove,
}: {
  locale: Locale
  items: SavedItem[]
  onRemove: (id: number) => void
}) {
  const d = t(locale)
  if (!items.length) return <p className="muted">{d.savedEmpty}</p>
  return (
    <div className="work-grid">
      {items.map((w) => (
        <div key={w.id} className="work-card">
          <Link href={`/${locale}/artists/${w.artist.slug}/works/${w.slug}`} className="tile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {w.thumb && <img src={w.thumb} alt={w.alt ?? ''} />}
          </Link>
          <span className="label">
            <span className="label__title">{w.title}</span>
            {w.year ? `, ${w.year}` : ''} · {w.artist.name}
          </span>
          <button
            type="button"
            className="text-button small"
            onClick={() => onRemove(w.id)}
            style={{ justifySelf: 'start' }}
          >
            {d.remove}
          </button>
        </div>
      ))}
    </div>
  )
}
