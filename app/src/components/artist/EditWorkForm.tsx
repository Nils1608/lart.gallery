'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { validateWorkInput, type WorkInputError } from '@/lib/artistWork'
import type { Dict } from '@/lib/i18n'

type Props = {
  d: Dict['artistArea']
  workId: number
  initial: { title: string; year: number | null; altText: string }
  image: { src: string; alt: string }
}

/**
 * Werk bearbeiten: links die Felder, rechts die Vorschau in Handygröße (lebt beim Tippen mit).
 * Speichern geht sofort live. Dieselben Regeln wie beim Anlegen, auch auf dem Server.
 */
export function EditWorkForm({ d, workId, initial, image }: Props) {
  const [title, setTitle] = useState(initial.title)
  const [year, setYear] = useState(initial.year ? String(initial.year) : '')
  const [altText, setAltText] = useState(initial.altText)
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const router = useRouter()
  const errors: Record<WorkInputError, string> = {
    title: d.errTitle,
    year: d.errYear,
    altText: d.errAltText,
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const v = validateWorkInput({ title, year, altText })
    if (!v.ok) {
      setState('error')
      return setMessage(errors[v.error])
    }
    setState('sending')
    setMessage(d.sending)
    try {
      const res = await fetch(`/api/works/kuenstler/werk/${workId}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(v.value),
      })
      const json = await res.json().catch(() => null)
      if (res.status === 401) return fail(d.errSign)
      if (!res.ok) {
        if (json?.error && json.error in errors) return fail(errors[json.error as WorkInputError])
        return fail(d.errGeneric)
      }
      setState('done')
      setMessage(d.saveDone)
      router.refresh()
    } catch {
      fail(d.errGeneric)
    }
  }

  function fail(text: string) {
    setState('error')
    setMessage(text)
  }

  return (
    <form className="artist-form artist-edit" onSubmit={submit} noValidate>
      <div className="artist-edit__fields">
        <div className="artist-form__field">
          <label htmlFor="ew-title">{d.fTitle}</label>
          <input
            id="ew-title"
            type="text"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="artist-form__field">
          <label htmlFor="ew-year">{d.fYear}</label>
          <input
            id="ew-year"
            type="number"
            inputMode="numeric"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
          />
        </div>
        <div className="artist-form__field">
          <label htmlFor="ew-alt">{d.fAlt}</label>
          <span className="artist-form__hint" id="ew-alt-hint">
            {d.fAltHint}
          </span>
          <textarea
            id="ew-alt"
            rows={3}
            maxLength={1000}
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            required
            aria-describedby="ew-alt-hint"
          />
        </div>
        <button type="submit" className="artist-form__submit" disabled={state === 'sending'}>
          {d.saveEdit}
        </button>
        <p className="artist-form__status" role="status" aria-live="polite">
          {message}
        </p>
      </div>
      <figure className="artist-preview" aria-label={d.preview}>
        <p className="artist-preview__label small muted">{d.preview}</p>
        <div className="artist-preview__frame">
          {image.src && <img src={image.src} alt={altText || image.alt} />}
        </div>
        <figcaption>
          <strong>{title || '—'}</strong> <span>{year}</span>
        </figcaption>
      </figure>
    </form>
  )
}
