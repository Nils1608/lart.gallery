'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { validateWorkInput, type WorkInputError } from '@/lib/artistWork'
import type { Dict } from '@/lib/i18n'

type Props = { d: Dict['artistArea']; artistId: number }

/**
 * Neues Werk anlegen: erst das Bild über die Medien-Schnittstelle, dann das Werk. Sofort live.
 * Die Regeln für Eingaben stehen in lib/artistWork und gelten auch auf dem Server.
 */
export function WorkForm({ d, artistId }: Props) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const router = useRouter()
  const file = useRef<HTMLInputElement>(null)
  const errors: Record<WorkInputError, string> = {
    title: d.errTitle,
    year: d.errYear,
    altText: d.errAltText,
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const input = {
      title: String(f.get('title') ?? ''),
      year: String(f.get('year') ?? ''),
      altText: String(f.get('altText') ?? ''),
    }
    const v = validateWorkInput(input)
    if (!v.ok) return fail(errors[v.error])
    const picked = file.current?.files?.[0]
    if (!picked) return fail(d.errFile)

    setState('sending')
    setMessage(d.sending)
    try {
      // 1. Bild: normale Medien-Schnittstelle, Zuordnung erzwingt der Server
      const up = new FormData()
      up.append('file', picked)
      up.append('_payload', JSON.stringify({ alt: v.value.altText, artist: artistId }))
      const mediaRes = await fetch('/api/media', {
        method: 'POST',
        credentials: 'include',
        body: up,
      })
      if (mediaRes.status === 401) return fail(d.errSign)
      const media = await mediaRes.json().catch(() => null)
      if (!mediaRes.ok || !media?.doc?.id) return fail(d.errFile)

      // 2. Werk: legt Titel, Jahr, Beschreibung und das Bild als Einzelwerk an
      const res = await fetch('/api/works/kuenstler/werk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...v.value, media: media.doc.id }),
      })
      const json = await res.json().catch(() => null)
      if (res.status === 401) return fail(d.errSign)
      if (!res.ok) {
        if (json?.error === 'too-small') return fail(d.errSmall)
        if (json?.error && json.error in errors) return fail(errors[json.error as WorkInputError])
        return fail(d.errGeneric)
      }
      setState('done')
      setMessage(d.done)
      e.currentTarget.reset()
      router.refresh() // die Liste der Werke oben zeigt das neue Werk
    } catch {
      fail(d.errGeneric)
    }
  }

  function fail(text: string) {
    setState('error')
    setMessage(text)
  }

  return (
    <form className="artist-form" onSubmit={submit} noValidate>
      <div className="artist-form__field">
        <label htmlFor="aw-title">{d.fTitle}</label>
        <input id="aw-title" name="title" type="text" maxLength={200} required />
      </div>
      <div className="artist-form__field">
        <label htmlFor="aw-year">{d.fYear}</label>
        <input id="aw-year" name="year" type="number" inputMode="numeric" required />
      </div>
      <div className="artist-form__field">
        <label htmlFor="aw-file">{d.fFile}</label>
        <input
          id="aw-file"
          name="file"
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
          required
        />
      </div>
      <div className="artist-form__field">
        <label htmlFor="aw-alt">{d.fAlt}</label>
        <span className="artist-form__hint" id="aw-alt-hint">
          {d.fAltHint}
        </span>
        <textarea
          id="aw-alt"
          name="altText"
          rows={3}
          maxLength={1000}
          required
          aria-describedby="aw-alt-hint"
        />
      </div>
      <button type="submit" className="artist-form__submit" disabled={state === 'sending'}>
        {d.submit}
      </button>
      <p className="artist-form__status" role="status" aria-live="polite">
        {message}
      </p>
    </form>
  )
}
