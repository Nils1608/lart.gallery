'use client'
import { useEffect, useState } from 'react'

import { SavedGrid, type SavedItem } from '@/components/pages/SavedGrid'
import type { Locale } from '@/lib/i18n'
import { readSaved, SAVED_EVENT, toggleSaved } from '@/lib/saved'

export function SavedList({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<SavedItem[] | null>(null)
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
  return <SavedGrid locale={locale} items={items} onRemove={toggleSaved} />
}
