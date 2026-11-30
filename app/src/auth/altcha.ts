import { createChallenge, verifySolution } from 'altcha-lib/v1'
import type { Payload } from 'payload'

import { keyedHash } from './magicLink'

/**
 * ALTCHA: kleines Rechenrätsel statt reCAPTCHA (Konzept „Spam-Schutz ohne Tracker", entschieden 30.11.2026).
 * Läuft komplett auf diesem Server: keine Cookies, keine Daten an Dritte, für Besucher*innen unsichtbar.
 * Der Server gibt eine signierte Aufgabe aus; der Browser sucht eine Zahl, die dazu passt; der Server prüft nur.
 * Jede Lösung gilt einmal (Replay-Schutz über login-requests.altchaHash) und nur kurz.
 */

/** Höchste zu probierende Zahl. Im Schnitt die Hälfte: auf dem Handy etwa eine Sekunde. */
export const ALTCHA_MAX_NUMBER = 100_000
export const ALTCHA_VALID_MINUTES = 10

const hmacKey = (payload: Payload) => keyedHash(payload.secret, 'altcha-v1')

export async function newAltchaChallenge(payload: Payload, now: Date = new Date()) {
  return createChallenge({
    hmacKey: hmacKey(payload),
    maxnumber: ALTCHA_MAX_NUMBER,
    expires: new Date(now.getTime() + ALTCHA_VALID_MINUTES * 60_000),
  })
}

/**
 * Prüft die vom Browser gelöste Aufgabe. Gibt den Hash der Lösung zurück (für den Replay-Schutz)
 * oder null, wenn sie ungültig, abgelaufen oder schon benutzt ist.
 */
export async function verifyAltcha(
  payload: Payload,
  token: unknown,
): Promise<{ hash: string } | null> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 2000) return null
  try {
    const ok = await verifySolution(token, hmacKey(payload), true)
    if (!ok) return null
  } catch {
    return null
  }
  const hash = keyedHash(payload.secret, token)
  const { totalDocs } = await payload.count({
    collection: 'login-requests',
    overrideAccess: true,
    where: { altchaHash: { equals: hash } },
  })
  return totalDocs > 0 ? null : { hash }
}
