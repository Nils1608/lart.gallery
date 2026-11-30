'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Browser-Seite von ALTCHA (siehe src/auth/altcha.ts). Kein Fremddienst, keine Cookies.
 * Die Aufgabe wird geholt, sobald jemand das Formular berührt, und im Hintergrund gelöst;
 * beim Absenden ist die Lösung meist schon da.
 */

type Challenge = {
  algorithm: string
  challenge: string
  salt: string
  signature: string
  maxnumber?: number
}

const toBytes = (hex: string) => {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

const same = (a: Uint8Array, b: Uint8Array) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** Sucht die Zahl, deren SHA-256-Hash zusammen mit dem Salz zur Aufgabe passt. */
export async function solve(c: Challenge, signal?: AbortSignal): Promise<string | null> {
  const started = performance.now()
  const enc = new TextEncoder()
  const target = toBytes(c.challenge)
  const max = c.maxnumber ?? 100_000
  for (let n = 0; n <= max; n++) {
    if (signal?.aborted) return null
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(c.salt + n)))
    if (same(hash, target)) {
      const json = JSON.stringify({
        algorithm: c.algorithm,
        challenge: c.challenge,
        number: n,
        salt: c.salt,
        signature: c.signature,
        took: Math.round(performance.now() - started),
      })
      return btoa(json)
    }
    // Zwischendurch Luft lassen, damit die Seite bedienbar bleibt
    if (n % 1500 === 0) await new Promise((r) => setTimeout(r))
  }
  return null
}

export type AltchaState = 'idle' | 'working' | 'ready' | 'failed'

/**
 * `touch()` beim ersten Berühren des Formulars aufrufen, `token()` beim Absenden.
 * Jede Lösung gilt nur einmal: nach dem Absenden mit `reset()` eine neue holen.
 */
export function useAltcha() {
  const [state, setState] = useState<AltchaState>('idle')
  const job = useRef<Promise<string | null> | null>(null)
  const abort = useRef<AbortController | null>(null)

  const run = useCallback(() => {
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setState('working')
    job.current = (async () => {
      try {
        const res = await fetch('/api/users/magic-link/challenge', { cache: 'no-store' })
        const c = (await res.json()) as Challenge & { demo?: boolean }
        // Demo ohne Server: nichts zu lösen
        if (!c.salt || c.demo) {
          setState('ready')
          return 'demo'
        }
        const token = await solve(c, ctl.signal)
        setState(token ? 'ready' : 'failed')
        return token
      } catch {
        setState('failed')
        return null
      }
    })()
  }, [])

  const touch = useCallback(() => {
    if (!job.current) run()
  }, [run])

  const token = useCallback(async () => {
    if (!job.current) run()
    return job.current as Promise<string | null>
  }, [run])

  const reset = useCallback(() => {
    job.current = null
    setState('idle')
  }, [])

  useEffect(() => () => abort.current?.abort(), [])

  return { state, touch, token, reset }
}
