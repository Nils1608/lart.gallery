'use client'
import React, { useRef, useState } from 'react'

/**
 * Anmeldung im Redaktionsbereich per Link. Ersetzt das Passwort-Formular von Payload
 * (das per CSS ausgeblendet ist, siehe custom.scss). Bewusst klein gehalten.
 */
export default function MagicLinkLogin() {
  const startedAt = useRef(Date.now())
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error' | 'limit'>('idle')

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setState('sending')
    const website = (e.currentTarget.elements.namedItem('website') as HTMLInputElement)?.value
    try {
      const res = await fetch('/api/users/magic-link/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          website,
          startedAt: startedAt.current,
          redirect: '/admin',
          locale: 'de',
        }),
      })
      setState(res.status === 429 ? 'limit' : res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent')
    return (
      <p className="lart-login__msg">
        Wenn es ein Konto für diese Adresse gibt, ist der Link unterwegs. Er gilt 15 Minuten.
      </p>
    )

  return (
    <form className="lart-login" onSubmit={submit}>
      <label htmlFor="lart-email">E-Mail</label>
      <input
        id="lart-email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px' }}>
        <label htmlFor="lart-website">Website</label>
        <input id="lart-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button type="submit" className="btn btn--style-primary" disabled={state === 'sending'}>
        Anmeldelink senden
      </button>
      {state === 'error' && (
        <p className="lart-login__msg">Das hat nicht geklappt. Bitte die Adresse prüfen.</p>
      )}
      {state === 'limit' && (
        <p className="lart-login__msg">Zu viele Versuche. Bitte später noch einmal.</p>
      )}
    </form>
  )
}
