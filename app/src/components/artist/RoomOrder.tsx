'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { Dict } from '@/lib/i18n'

export type RoomOrderItem = { id: string; label: string }

/**
 * Wandfolge ordnen mit Schaltflächen „nach oben" und „nach unten" (ohne Ziehen, damit es mit
 * Tastatur und Screenreader funktioniert). Gespeichert wird die ganze neue Reihenfolge.
 */
export function RoomOrder({ d, items: start }: { d: Dict['artistArea']; items: RoomOrderItem[] }) {
  const [items, setItems] = useState(start)
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const router = useRouter()

  const move = (i: number, by: -1 | 1) => {
    const j = i + by
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems(next)
    setState('idle')
  }

  const save = async () => {
    setState('sending')
    try {
      const res = await fetch('/api/artists/kuenstler/raum/reihenfolge', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ order: items.map((x) => x.id) }),
      })
      if (!res.ok) return setState('error')
      setState('done')
      router.refresh()
    } catch {
      setState('error')
    }
  }

  return (
    <div className="room-order">
      <ol className="room-order__list">
        {items.map((it, i) => (
          <li key={it.id}>
            <span className="room-order__label">
              {i + 1}. {it.label}
            </span>
            <span className="room-order__moves">
              <button
                type="button"
                className="link link--plain"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={`${d.orderUp}: ${it.label}`}
              >
                <span>↑ {d.orderUp}</span>
              </button>
              <button
                type="button"
                className="link link--plain"
                onClick={() => move(i, 1)}
                disabled={i === items.length - 1}
                aria-label={`${d.orderDown}: ${it.label}`}
              >
                <span>↓ {d.orderDown}</span>
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="artist-form__submit"
        onClick={save}
        disabled={state === 'sending'}
      >
        {d.orderSave}
      </button>
      <p className="artist-form__status" role="status" aria-live="polite">
        {state === 'done' ? d.orderSaved : state === 'error' ? d.errGeneric : ''}
      </p>
    </div>
  )
}
