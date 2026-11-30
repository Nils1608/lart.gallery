/**
 * Künstlerbereich in der Demo: dieselben Texte und Formulare wie auf der echten Seite,
 * aber ohne Server. Anlegen wird nur angezeigt, nichts wird gespeichert oder verschickt.
 */
import React, { useState } from 'react'

import { ArtistSignIn } from '@/components/artist/ArtistSignIn'
import { EditWorkForm } from '@/components/artist/EditWorkForm'
import { validateWorkInput, type WorkInputError } from '@/lib/artistWork'
import type { Locale } from '@/lib/i18n'
import { t } from '@/lib/i18n'

import type { DLocale } from './types'

type Row = { id: number; title: string; year: number }

export function DemoArtistArea({
  L,
  locale,
  signedIn,
}: {
  L: DLocale
  locale: Locale
  signedIn: boolean
}) {
  const d = t(locale).artistArea
  const artist = L.artists[0]
  const [added, setAdded] = useState<Row[]>([])
  const works: Row[] = [
    ...added,
    ...(artist?.works ?? []).map((w) => ({ id: w.id, title: w.title, year: w.year ?? 0 })),
  ]

  return (
    <main className="wrap artist-area">
      <h1 className="page-title">{d.title}</h1>
      {!signedIn ? (
        <>
          <p>{d.notArtist}</p>
          <ArtistSignIn d={d} locale={locale} />
        </>
      ) : (
        <>
          <section aria-labelledby="works-h">
            <h2 id="works-h">{d.works}</h2>
            {works.length === 0 ? (
              <p>{d.noWorks}</p>
            ) : (
              <ul className="artist-works">
                {works.map((w) => (
                  <li key={w.id}>
                    <strong>{w.title}</strong> <span>{w.year}</span>
                    <a href={`#/${locale}/kuenstler/werk/${w.id}`} className="link">
                      <span>{d.edit}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="new-h">
            <h2 id="new-h">{d.newWork}</h2>
            <p>{d.newHint}</p>
            <DemoWorkForm d={d} locale={locale} onAdd={(r) => setAdded((a) => [r, ...a])} />
          </section>
        </>
      )}
    </main>
  )
}

/** Formular wie im echten Künstlerbereich; Prüfung gleich, Speichern nur simuliert. */
function DemoWorkForm({
  d,
  locale,
  onAdd,
}: {
  d: ReturnType<typeof t>['artistArea']
  locale: Locale
  onAdd: (r: Row) => void
}) {
  const [message, setMessage] = useState('')
  const demoNote = locale === 'de' ? '(Demo: nur hier zu sehen)' : '(Demo: visible only here)'
  const errors: Record<WorkInputError, string> = {
    title: d.errTitle,
    year: d.errYear,
    altText: d.errAltText,
  }
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = validateWorkInput({
      title: String(f.get('title') ?? ''),
      year: String(f.get('year') ?? ''),
      altText: String(f.get('altText') ?? ''),
    })
    if (!v.ok) {
      return setMessage(errors[v.error])
    }
    const picked = (e.currentTarget.elements.namedItem('file') as HTMLInputElement).files?.[0]
    if (!picked) {
      return setMessage(d.errFile)
    }
    onAdd({ id: Date.now(), title: v.value.title, year: v.value.year })
    setMessage(`${d.done} ${demoNote}`)
    e.currentTarget.reset()
  }
  return (
    <form className="artist-form" onSubmit={submit} noValidate>
      <div className="artist-form__field">
        <label htmlFor="dw-title">{d.fTitle}</label>
        <input id="dw-title" name="title" type="text" maxLength={200} required />
      </div>
      <div className="artist-form__field">
        <label htmlFor="dw-year">{d.fYear}</label>
        <input id="dw-year" name="year" type="number" inputMode="numeric" required />
      </div>
      <div className="artist-form__field">
        <label htmlFor="dw-file">{d.fFile}</label>
        <input
          id="dw-file"
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
          required
        />
      </div>
      <div className="artist-form__field">
        <label htmlFor="dw-alt">{d.fAlt}</label>
        <span className="artist-form__hint" id="dw-alt-hint">
          {d.fAltHint}
        </span>
        <textarea
          id="dw-alt"
          name="altText"
          rows={3}
          maxLength={1000}
          required
          aria-describedby="dw-alt-hint"
        />
      </div>
      <button type="submit" className="artist-form__submit">
        {d.submit}
      </button>
      <p className="artist-form__status" role="status" aria-live="polite">
        {message}
      </p>
    </form>
  )
}

/** Bearbeiten in der Demo: dasselbe Formular wie auf der echten Seite, Speichern nur simuliert. */
export function DemoEditWork({
  L,
  locale,
  id,
  signedIn,
}: {
  L: DLocale
  locale: Locale
  id: number
  signedIn: boolean
}) {
  const d = t(locale).artistArea
  const artist = L.artists[0]
  const work = L.artists[0]?.works.find((w) => w.id === id)
  const roomWork = artist
    ? Object.values(L.rooms[artist.slug!]?.works ?? {}).find((w) => w.id === id)
    : undefined
  if (!signedIn || !work)
    return (
      <main className="wrap artist-area">
        <h1 className="page-title">{d.editTitle}</h1>
        <p>{signedIn ? d.noSuchWork : d.notArtist}</p>
        <p>
          <a href={`#/${locale}/kuenstler`}>{d.backToWorks}</a>
        </p>
      </main>
    )
  return (
    <main className="wrap artist-area">
      <h1 className="page-title">{d.editTitle}</h1>
      <p className="small muted">{d.editHint}</p>
      <EditWorkForm
        d={d}
        workId={work.id}
        initial={{
          title: work.title,
          year: work.year ?? null,
          altText: work.img?.alt ?? '',
          altTextEn: '',
          availability: work.availability,
          priceOnRequest: roomWork?.priceOnRequest ?? false,
          price: roomWork?.price ?? null,
        }}
        image={{ src: work.img?.thumb ?? '', alt: work.img?.alt ?? '' }}
      />
      <p>
        <a href={`#/${locale}/kuenstler`}>{d.backToWorks}</a>
      </p>
    </main>
  )
}
