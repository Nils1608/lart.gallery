import { createHash, createHmac, randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'
import { getFieldsToSign, jwtSign } from 'payload'
import { addSessionToUser, generatePayloadCookie } from 'payload/shared'

import { loginMail } from './mailText'

/**
 * Anmeldung per Link (Konzept „Login per E-Mail-Link", entschieden):
 * - Link einmalig nutzbar, 15 Minuten gültig (Einstellung)
 * - danach 30 Tage angemeldet (Users.auth.tokenExpiration)
 * - Limits pro Adresse und pro Netzwerk, Honigtopf-Feld, Mindest-Ausfüllzeit
 * - kein Passwort, kein Fremddienst
 */

export type Locale = 'de' | 'en'
export type InterestRole = 'sammler' | 'kurator' | 'galerist'

export type LinkRequest = {
  email: string
  /** Nur bei neuer Interessent*in: Pflichtprofil Name + Rolle */
  name?: string
  interestRole?: InterestRole
  /** Öffentliche Anmeldung im Werkschild: unbekannte Adresse legt eine Interessent*in an (Profil folgt nach dem Klick) */
  register?: boolean
  redirect?: string
  locale?: Locale
  /** Verstecktes Feld, muss leer bleiben */
  honeypot?: string
  /** Zeitpunkt, an dem das Formular angezeigt wurde (ms seit 1970) */
  startedAt?: number
  ip?: string
  /** Hash der gelösten ALTCHA-Aufgabe (vom Endpunkt geprüft); wird mit protokolliert */
  altchaHash?: string
}

export type LinkOutcome =
  | 'sent' // Link an bestehendes Konto
  | 'registered' // neue Interessent*in angelegt, Link verschickt
  | 'unknown' // Adresse unbekannt und kein Pflichtprofil: nichts verschickt
  | 'spam' // Honigtopf oder zu schnell: nichts verschickt
  | 'rate-limited'
  | 'invalid'

type Limits = {
  linksPerEmailPerHour: number
  linksPerNetworkPerHour: number
  minFormSeconds: number
  linkValidMinutes: number
}

const DEFAULT_LIMITS: Limits = {
  linksPerEmailPerHour: 5,
  linksPerNetworkPerHour: 20,
  minFormSeconds: 3,
  linkValidMinutes: 15,
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')
export const keyedHash = (secret: string, v: string) =>
  createHmac('sha256', secret).update(v).digest('hex')

/** Nur relative Pfade derselben Seite, damit der Link nicht auf fremde Seiten umleitet. */
export const safeRedirect = (r: unknown, fallback = '/'): string => {
  if (typeof r !== 'string' || r.length > 500) return fallback
  if (!r.startsWith('/') || r.startsWith('//') || r.startsWith('/\\')) return fallback
  return r
}

async function getLimits(
  payload: Payload,
): Promise<Limits & { fromName?: string; fromAddress?: string }> {
  try {
    const s = (await payload.findGlobal({ slug: 'settings', overrideAccess: true, depth: 0 })) as {
      limits?: Partial<Limits>
      mail?: { fromName?: string; fromAddress?: string }
    }
    const l = s?.limits ?? {}
    return {
      linksPerEmailPerHour: l.linksPerEmailPerHour ?? DEFAULT_LIMITS.linksPerEmailPerHour,
      linksPerNetworkPerHour: l.linksPerNetworkPerHour ?? DEFAULT_LIMITS.linksPerNetworkPerHour,
      minFormSeconds: l.minFormSeconds ?? DEFAULT_LIMITS.minFormSeconds,
      linkValidMinutes: l.linkValidMinutes ?? DEFAULT_LIMITS.linkValidMinutes,
      fromName: s?.mail?.fromName,
      fromAddress: s?.mail?.fromAddress,
    }
  } catch {
    return DEFAULT_LIMITS
  }
}

async function countSince(
  payload: Payload,
  field: 'emailHash' | 'ipHash',
  value: string,
  since: Date,
) {
  const { totalDocs } = await payload.count({
    collection: 'login-requests',
    overrideAccess: true,
    where: {
      and: [{ [field]: { equals: value } }, { createdAt: { greater_than: since.toISOString() } }],
    },
  })
  return totalDocs
}

/** Fordert einen Anmeldelink an. Die Antwort an Besucher*innen ist immer gleich (verrät nicht, ob es ein Konto gibt). */
export async function requestLoginLink(
  payload: Payload,
  input: LinkRequest,
  now: Date = new Date(),
): Promise<{ outcome: LinkOutcome }> {
  const email = String(input.email ?? '')
    .trim()
    .toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 254) return { outcome: 'invalid' }

  const limits = await getLimits(payload)
  const emailHash = keyedHash(payload.secret, email)
  const ipHash = input.ip ? keyedHash(payload.secret, input.ip) : undefined

  const log = (outcome: LinkOutcome) =>
    payload.create({
      collection: 'login-requests',
      overrideAccess: true,
      data: { emailHash, ipHash, outcome, altchaHash: input.altchaHash },
    })

  // Spam-Schutz: Honigtopf und Mindest-Ausfüllzeit
  const tooFast =
    typeof input.startedAt === 'number' &&
    now.getTime() - input.startedAt < limits.minFormSeconds * 1000
  const missingTime = typeof input.startedAt !== 'number'
  if ((input.honeypot && input.honeypot.trim() !== '') || tooFast || missingTime) {
    await log('spam')
    return { outcome: 'spam' }
  }

  // Limits pro Adresse und pro Netzwerk (letzte Stunde)
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000)
  const [perEmail, perIp] = await Promise.all([
    countSince(payload, 'emailHash', emailHash, hourAgo),
    ipHash ? countSince(payload, 'ipHash', ipHash, hourAgo) : Promise.resolve(0),
  ])
  if (perEmail >= limits.linksPerEmailPerHour || perIp >= limits.linksPerNetworkPerHour) {
    await log('rate-limited')
    return { outcome: 'rate-limited' }
  }

  // Konto suchen oder Interessent*in anlegen
  const found = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { email: { equals: email } },
  })
  type U = { id: number; email: string; role?: string | null; locale?: string | null }
  let user = found.docs[0] as U | undefined
  let outcome: LinkOutcome = 'sent'

  if (!user) {
    const name = String(input.name ?? '').trim()
    const roleOk =
      input.interestRole && ['sammler', 'kurator', 'galerist'].includes(input.interestRole)
    if (!input.register && (!name || !roleOk)) {
      await log('unknown')
      return { outcome: 'unknown' }
    }
    // Nur Interessent*innen können sich selbst registrieren. Künstler*innen nur auf Einladung.
    user = (await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email,
        name: name ? name.slice(0, 200) : undefined,
        role: 'interessent',
        interestRole: roleOk ? input.interestRole : undefined,
        locale: input.locale ?? 'de',
      },
    })) as unknown as U
    outcome = 'registered'
  }

  const isTeam = user!.role === 'admin' || user!.role === 'redaktion'
  const token = randomBytes(32).toString('base64url')
  await payload.create({
    collection: 'login-tokens',
    overrideAccess: true,
    data: {
      tokenHash: sha256(token),
      user: user!.id,
      expiresAt: new Date(now.getTime() + limits.linkValidMinutes * 60 * 1000).toISOString(),
      redirect: safeRedirect(input.redirect, isTeam ? '/admin' : '/'),
    },
  })
  await log(outcome)

  const base = (
    payload.config.serverURL ||
    process.env.SERVER_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '')
  const locale: Locale = input.locale ?? (user!.locale === 'en' ? 'en' : 'de')
  const link = `${base}/api/users/magic-link/verify?token=${encodeURIComponent(token)}&lang=${locale}`
  const mail = loginMail(locale, link, limits.linkValidMinutes)

  if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'production') {
    payload.logger.info(`Anmeldelink (lokal, keine Mail verschickt) für ${email}: ${link}`)
  }

  await payload.sendEmail({
    to: email,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    ...(limits.fromAddress
      ? { from: `"${(limits.fromName ?? "L'ART").replace(/"/g, '')}" <${limits.fromAddress}>` }
      : {}),
  })

  return { outcome }
}

export type ConsumeResult =
  | { ok: true; userId: number | string; cookie: string; redirect: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' }

/**
 * Löst einen Link ein: genau einmal, nur innerhalb der Gültigkeit.
 * Das Einlösen ist ein einzelner SQL-Befehl, damit zwei gleichzeitige Klicks nicht beide gelingen.
 */
export async function consumeLoginToken(
  payload: Payload,
  rawToken: string,
  req: PayloadRequest,
  now: Date = new Date(),
): Promise<ConsumeResult> {
  if (typeof rawToken !== 'string' || rawToken.length < 20 || rawToken.length > 200)
    return { ok: false, reason: 'invalid' }
  const tokenHash = sha256(rawToken)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (payload.db as any).drizzle
  const result = await db.execute(sql`
    UPDATE login_tokens
       SET used_at = ${now.toISOString()}
     WHERE token_hash = ${tokenHash}
       AND used_at IS NULL
       AND expires_at > ${now.toISOString()}
    RETURNING user_id, redirect
  `)
  const row = (result.rows ?? result)[0] as { user_id: number; redirect: string | null } | undefined

  if (!row) {
    const existing = await payload.find({
      collection: 'login-tokens',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { tokenHash: { equals: tokenHash } },
    })
    const t = existing.docs[0] as { usedAt?: string | null } | undefined
    if (!t) return { ok: false, reason: 'invalid' }
    return { ok: false, reason: t.usedAt ? 'used' : 'expired' }
  }

  const collection = payload.collections.users
  const collectionConfig = collection.config
  // Roh aus der Datenbank (inkl. Sitzungen), wie in Payloads eigener Anmeldung.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const user = (await payload.db.findOne({
    collection: 'users',
    req,
    where: { id: { equals: row.user_id } },
  })) as any
  if (!user) return { ok: false, reason: 'invalid' }

  if (!user.emailConfirmedAt) {
    await payload.db.updateOne({
      collection: 'users',
      id: user.id,
      data: { emailConfirmedAt: now.toISOString() },
      req,
      returning: false,
    })
    user.emailConfirmedAt = now.toISOString()
  }

  const { sid } = await addSessionToUser({ collectionConfig, payload, req, user })
  const fieldsToSign = getFieldsToSign({ collectionConfig, email: user.email, sid, user })
  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: collectionConfig.auth.tokenExpiration,
  })
  const cookie = generatePayloadCookie({
    collectionAuthConfig: collectionConfig.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  }) as string

  const isTeam = user.role === 'admin' || user.role === 'redaktion'
  return {
    ok: true,
    userId: user.id,
    cookie,
    redirect: safeRedirect(row.redirect, isTeam ? '/admin' : '/'),
  }
}
