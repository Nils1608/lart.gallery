'use client'
import { BookmarkSimple, MagnifyingGlassPlus, X } from '@phosphor-icons/react/dist/ssr'
import { useEffect, useRef, useState } from 'react'

import { useAltcha } from '@/lib/altchaClient'
import { type Dict, fmtPrice } from '@/lib/i18n'
import { readSaved, toggleSaved } from '@/lib/saved'

import type { RoomData, RoomWork } from './types'

/** Blatt: Preis, Text, Anfrage per Tipp. Handy von unten, Computer als Spalte rechts. */
export function Sheet({
  open,
  work,
  data,
  d,
  onClose,
  onZoom,
}: {
  open: boolean
  work: RoomWork | null
  data: RoomData
  d: Dict
  onClose: () => void
  onZoom?: () => void
}) {
  const [inquire, setInquire] = useState(false)
  const [saved, setSaved] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    setInquire(false)
    setSaved(work ? readSaved().includes(work.id) : false)
  }, [work])
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])
  if (!work) return null
  const avail =
    work.availability === 'verkauft'
      ? d.sold
      : work.availability === 'unverkaeuflich'
        ? d.notForSale
        : d.available

  return (
    <>
      {open && <div className="sheet-backdrop" onClick={onClose} aria-hidden />}
      <aside
        ref={ref}
        className="sheet"
        data-open={open ? 'true' : 'false'}
        aria-hidden={!open}
        aria-label={work.title}
        tabIndex={-1}
        // geschlossen nicht per Tastatur erreichbar
        {...(!open ? { inert: true } : {})}
      >
        <div className="sheet__handle" />
        <div className="sheet__head">
          <h2 className="sheet__title">
            {work.title}
            {work.year ? `, ${work.year}` : ''}
          </h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label={d.close}>
            <X aria-hidden />
          </button>
        </div>
        <p className="label" style={{ margin: 0 }}>
          {[work.material, work.duration || work.dimensions, work.edition]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p style={{ margin: 'var(--space-2) 0 0' }}>{avail}</p>

        <Price work={work} data={data} d={d} />

        {work.text && <p style={{ marginTop: 'var(--space-3)' }}>{work.text}</p>}

        {work.installation && work.curatorNotes && (
          <section>
            <h3 className="kicker">{d.forCurators}</h3>
            <p className="small">{work.curatorNotes}</p>
          </section>
        )}

        <div className="sheet__actions">
          <button
            type="button"
            className="link"
            onClick={() => setInquire((v) => !v)}
            aria-expanded={inquire}
          >
            <span>{d.inquire}</span>
          </button>
          {onZoom && (
            <button type="button" className="plain" onClick={onZoom}>
              <MagnifyingGlassPlus className="icon" aria-hidden />
              {d.zoom}
            </button>
          )}
          <button
            type="button"
            className="plain"
            aria-pressed={saved}
            onClick={() => setSaved(toggleSaved(work.id))}
          >
            <BookmarkSimple className="icon" weight={saved ? 'fill' : 'regular'} aria-hidden />
            {saved ? d.savedOne : d.save}
          </button>
        </div>

        {inquire && (
          <section>
            {data.signedIn ? (
              <InquiryForm work={work} data={data} d={d} />
            ) : (
              <SignInForm data={data} d={d} intro={d.signInHint} idp="inq" />
            )}
          </section>
        )}
      </aside>
    </>
  )
}

/** Im Blatt steht immer genau einer von drei Fällen (Konzept „Preis im Blatt"). */
function Price({ work, data, d }: { work: RoomWork; data: RoomData; d: Dict }) {
  if (work.availability !== 'verfuegbar') return null
  if (work.priceOnRequest) return <p className="price">{d.priceOnRequest}</p>
  if (data.signedIn)
    return (
      <p className="price">
        {work.price != null ? fmtPrice(data.locale, work.price) : d.priceOnRequest}
      </p>
    )
  return (
    <details className="note" style={{ marginTop: 'var(--space-3)' }}>
      <summary className="link" style={{ listStyle: 'none' }}>
        <span>{d.signInToSee}</span>
      </summary>
      <SignInForm data={data} d={d} intro={d.signInHint} idp="price" />
    </details>
  )
}

const back = () => {
  const u = new URL(location.href)
  u.searchParams.set('sheet', '1')
  return u.pathname + u.search
}

function SignInForm({
  data,
  d,
  intro,
  idp,
}: {
  data: RoomData
  d: Dict
  intro: string
  idp: string
}) {
  const startedAt = useRef(Date.now())
  const altcha = useAltcha()
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error' | 'limit' | 'captcha'>(
    'idle',
  )
  if (state === 'sent') return <p className="small">{d.linkSent}</p>
  return (
    <form
      className="form"
      onFocusCapture={altcha.touch}
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        setState('busy')
        try {
          const solved = await altcha.token()
          if (!solved) {
            altcha.reset()
            setState('captcha')
            return
          }
          const res = await fetch('/api/users/magic-link/request', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              email: f.get('email'),
              register: true,
              website: f.get('website'),
              altcha: solved,
              startedAt: startedAt.current,
              redirect: back(),
              locale: data.locale,
            }),
          })
          if (!res.ok) altcha.reset()
          setState(res.status === 429 ? 'limit' : res.ok ? 'sent' : 'error')
        } catch {
          altcha.reset()
          setState('error')
        }
      }}
    >
      <p className="small muted" style={{ margin: 0 }}>
        {intro}
      </p>
      <label htmlFor={`${idp}-email`}>{d.email}</label>
      <input id={`${idp}-email`} name="email" type="email" autoComplete="email" required />
      <div className="hp" aria-hidden>
        <label htmlFor={`${idp}-website`}>Website</label>
        <input id={`${idp}-website`} name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <button type="submit" className="link" disabled={state === 'busy'}>
          <span>{d.sendLink}</span>
        </button>
      </div>
      <p className="small muted" role="status" style={{ margin: 0 }}>
        {state === 'busy' && altcha.state === 'working' ? d.checking : ''}
      </p>
      {state === 'error' && <p className="small">{d.error}</p>}
      {state === 'limit' && <p className="small">{d.tooMany}</p>}
      {state === 'captcha' && <p className="small">{d.captchaFail}</p>}
    </form>
  )
}

function InquiryForm({ work, data, d }: { work: RoomWork; data: RoomData; d: Dict }) {
  // „Kauf" nur bei verfügbaren Werken (verkauft und unverkäuflich: Leihgabe, Ausstellung, Presse, Sonstiges)
  const canBuy = work.availability === 'verfuegbar'
  const startedAt = useRef(Date.now())
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error' | 'limit' | 'expired'>(
    'idle',
  )
  if (state === 'sent')
    return (
      <div className="note">
        <p>
          <strong style={{ fontWeight: 500 }}>{d.sentTitle}</strong>
        </p>
        <p className="small muted">{d.sentText}</p>
      </div>
    )
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        setState('busy')
        try {
          const res = await fetch('/api/inquiries/submit', {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              work: work.id,
              interestType: f.get('type'),
              message: f.get('message'),
              name: f.get('name') ?? undefined,
              interestRole: f.get('role') ?? undefined,
              website: f.get('website'),
              startedAt: startedAt.current,
            }),
          })
          setState(
            res.status === 429
              ? 'limit'
              : res.status === 401
                ? 'expired'
                : res.ok
                  ? 'sent'
                  : 'error',
          )
        } catch {
          setState('error')
        }
      }}
    >
      <p className="small muted" style={{ margin: 0 }}>
        {d.signedInAs} {data.signedIn?.name}
      </p>
      {data.signedIn?.needsProfile && (
        <>
          <p className="small muted" style={{ margin: 0 }}>
            {d.profileHint}
          </p>
          <label htmlFor="iq-name">{d.name}</label>
          <input id="iq-name" name="name" autoComplete="name" required maxLength={200} />
          <label htmlFor="iq-role">{d.role}</label>
          <select id="iq-role" name="role" required defaultValue="">
            <option value="" disabled />
            <option value="sammler">{d.collector}</option>
            <option value="kurator">{d.curator}</option>
            <option value="galerist">{d.gallerist}</option>
          </select>
        </>
      )}
      <label htmlFor="iq-type">{d.inquiryType}</label>
      <select id="iq-type" name="type" defaultValue={canBuy ? 'kauf' : 'leihgabe'}>
        {Object.entries(d.types)
          .filter(([k]) => canBuy || k !== 'kauf')
          .map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
      </select>
      <label htmlFor="iq-msg">{d.message}</label>
      <textarea id="iq-msg" name="message" required maxLength={4000} />
      <div className="hp" aria-hidden>
        <label htmlFor="iq-website">Website</label>
        <input id="iq-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <button type="submit" className="link" disabled={state === 'busy'}>
          <span>{d.send}</span>
        </button>
      </div>
      {state === 'error' && <p className="small">{d.error}</p>}
      {state === 'limit' && <p className="small">{d.tooMany}</p>}
      {state === 'expired' && (
        <p className="small" role="alert">
          {d.sessionExpired}
        </p>
      )}
    </form>
  )
}
