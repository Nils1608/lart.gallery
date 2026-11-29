'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { type Locale, t } from '@/lib/i18n'
import { readSaved, SAVED_EVENT, toggleSaved } from '@/lib/saved'

type Item = {
  id: number
  title: string
  year?: number
  slug: string
  artist: { name: string; slug: string }
  thumb?: string
  alt?: string
}

export function SavedList({ locale }: { locale: Locale }) {
  const d = t(locale)
  const [items, setItems] = useState<Item[] | null>(null)
  useEffect(() => {
    const load = async () => {
      const ids = readSaved()
      if (!ids.length) return setItems([])
      const qs = ids.map((id, i) => `where[id][in][${i}]=${id}`).join('&')
      const res = await fetch(`/api/works?${qs}&depth=2&limit=100&locale=${locale}`, {
        credentials: 'include',
      })
      const json = await res.json()
      setItems(
        (json.docs ?? []).map((w: Record<string, any>) => {
          const wall = (w.walls ?? []).find((x: any) => x.image || x.images || x.poster)
          const m = wall?.image ?? wall?.images?.[0] ?? wall?.poster
          return {
            id: w.id,
            title: w.title,
            year: w.year,
            slug: w.slug,
            artist: { name: w.artist?.name, slug: w.artist?.slug },
            thumb: m?.sizes?.w480?.url ?? m?.url,
            alt: w.altText,
          }
        }),
      )
    }
    load()
    window.addEventListener(SAVED_EVENT, load)
    return () => window.removeEventListener(SAVED_EVENT, load)
  }, [locale])
  if (items === null) return null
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
            onClick={() => toggleSaved(w.id)}
            style={{ justifySelf: 'start' }}
          >
            {d.remove}
          </button>
        </div>
      ))}
    </div>
  )
}
