'use client'
import React, { useRef, useState } from 'react'

import { useAltcha } from '@/lib/altchaClient'

type Texts = {
  signInLabel: string
  signInButton: string
  signInSent: string
  signInError: string
  signInBusy: string
  signInCaptcha: string
  signInLimit: string
}

/**
 * Anmeldung im Künstlerbereich per E-Mail-Link, ohne Passwort. Kein Register: nur bestehende
 * Künstler*innen-Konten bekommen einen Link. Die Antwort ist für bekannte und unbekannte Adressen gleich.
 */
export function ArtistSignIn({ d, locale }: { d: Texts; locale: string }) {
  const startedAt = useRef(Date.now())
  const [email, setEmail] = useState('')
  const altcha = useAltcha()
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error' | 'limit' | 'captcha'>(
    'idle',
  )

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setState('sending')
    const website = (e.currentTarget.elements.namedItem('website') as HTMLInputElement)?.value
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
          email,
          website,
          altcha: solved,
          startedAt: startedAt.current,
          redirect: `/${locale}/kuenstler`,
          locale,
        }),
      })
      if (!res.ok) altcha.reset()
      setState(res.status === 429 ? 'limit' : res.ok ? 'sent' : 'error')
    } catch {
      altcha.reset()
      setState('error')
    }
  }

  if (state === 'sent') return <p className="small">{d.signInSent}</p>

  return (
    <form className="form" onSubmit={submit} onFocusCapture={altcha.touch}>
      <label htmlFor="artist-email">{d.signInLabel}</label>
      <input
        id="artist-email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px' }}>
        <label htmlFor="artist-website">Website</label>
        <input id="artist-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <button type="submit" className="link" disabled={state === 'sending'}>
          <span>{d.signInButton}</span>
        </button>
      </div>
      {state === 'sending' && altcha.state === 'working' && (
        <p className="small muted" role="status">
          {d.signInBusy}
        </p>
      )}
      {state === 'error' && <p className="small">{d.signInError}</p>}
      {state === 'captcha' && <p className="small">{d.signInCaptcha}</p>}
      {state === 'limit' && <p className="small">{d.signInLimit}</p>}
    </form>
  )
}
