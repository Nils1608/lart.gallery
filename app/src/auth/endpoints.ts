import type { Endpoint, PayloadRequest } from 'payload'

import { newAltchaChallenge, verifyAltcha } from './altcha'
import { consumeLoginToken, type InterestRole, type Locale, requestLoginLink } from './magicLink'

/**
 * Netzwerk-Adresse der Besucher*in. Auf dem Server setzt der vorgeschaltete
 * Proxy (Caddy) X-Forwarded-For; nur dann darauf vertrauen (TRUST_PROXY=1).
 */
const clientIp = (req: PayloadRequest): string | undefined => {
  if (process.env.TRUST_PROXY !== '1') return undefined
  const xff = req.headers.get('x-forwarded-for')
  return xff?.split(',')[0]?.trim() || undefined
}

async function readBody(req: PayloadRequest): Promise<Record<string, unknown>> {
  const type = req.headers.get('content-type') || ''
  try {
    if (type.includes('application/json'))
      return ((await req.json?.()) ?? {}) as Record<string, unknown>
    if (type.includes('form')) {
      const fd = await (req as unknown as Request).formData()
      return Object.fromEntries(fd.entries())
    }
  } catch {
    /* leerer Körper */
  }
  return {}
}

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Zwischenseite vor dem Einlösen. Grund: Mail-Programme und Virenscanner öffnen Links
 * oft automatisch. Würde schon das Öffnen den Link einlösen, wäre er verbraucht,
 * bevor die Person klickt. Erst der Knopf (POST) löst ein.
 * PLATZHALTER-Gestaltung; wird in Schritt 2 im Design der Seite gebaut.
 */
export function page(lang: Locale, title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff;color:#26292D;font-family:system-ui,sans-serif}main{max-width:28rem;padding:2rem}h1{font-weight:400;font-size:1.6rem}button,a.btn{all:unset;cursor:pointer;font-size:1.1rem;min-height:44px;display:inline-flex;align-items:center;border-bottom:2px solid #F58220}button:focus-visible,a:focus-visible{outline:2px solid #26292D;outline-offset:4px}</style></head><body><main>${body}</main></body></html>`,
    {
      status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'referrer-policy': 'no-referrer',
      },
    },
  )
}

const T = {
  de: {
    confirmTitle: 'Anmelden bei L’ART',
    confirmBtn: 'Jetzt anmelden →',
    failTitle: 'Der Link gilt nicht mehr',
    failText: 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte fordern Sie einen neuen an.',
    back: 'Zur Startseite →',
  },
  en: {
    confirmTitle: 'Sign in to L’ART',
    confirmBtn: 'Sign in now →',
    failTitle: 'This link is no longer valid',
    failText: 'The link has expired or was already used. Please request a new one.',
    back: 'Back to home →',
  },
} as const

const langOf = (req: PayloadRequest): Locale => {
  const q = new URL(req.url || 'http://x').searchParams.get('lang')
  if (q === 'en' || q === 'de') return q
  return (req.headers.get('accept-language') || '').toLowerCase().startsWith('de') ? 'de' : 'en'
}

export const magicLinkEndpoints: Endpoint[] = [
  {
    path: '/magic-link/challenge',
    method: 'get',
    handler: async (req) =>
      Response.json(await newAltchaChallenge(req.payload), {
        headers: { 'cache-control': 'no-store' },
      }),
  },
  {
    path: '/magic-link/request',
    method: 'post',
    handler: async (req) => {
      const b = await readBody(req)
      // ALTCHA vor jedem Link-Versand (Konzept „Spam-Schutz ohne Tracker")
      const solved = await verifyAltcha(req.payload, b.altcha)
      if (!solved) return Response.json({ ok: false, error: 'captcha' }, { status: 400 })
      const { outcome } = await requestLoginLink(req.payload, {
        altchaHash: solved.hash,
        email: String(b.email ?? ''),
        name: b.name ? String(b.name) : undefined,
        interestRole: b.interestRole as InterestRole | undefined,
        register: b.register === true,
        redirect: b.redirect ? String(b.redirect) : undefined,
        locale: b.locale === 'en' ? 'en' : b.locale === 'de' ? 'de' : undefined,
        honeypot: b.website ? String(b.website) : undefined,
        startedAt: b.startedAt !== undefined ? Number(b.startedAt) : undefined,
        ip: clientIp(req),
      })
      if (outcome === 'invalid')
        return Response.json({ ok: false, error: 'invalid-email' }, { status: 400 })
      if (outcome === 'rate-limited')
        return Response.json({ ok: false, error: 'rate-limited' }, { status: 429 })
      // Bewusst immer dieselbe Antwort, ob es ein Konto gibt oder nicht (auch bei Spam),
      // damit niemand Adressen durchprobieren kann. Name und Rolle folgen nach dem Klick im Blatt.
      return Response.json({ ok: true })
    },
  },
  {
    path: '/magic-link/verify',
    method: 'get',
    handler: async (req) => {
      const lang = langOf(req)
      const token = new URL(req.url || 'http://x').searchParams.get('token') || ''
      const t = T[lang]
      return page(
        lang,
        t.confirmTitle,
        `<h1>${t.confirmTitle}</h1><form method="post" action="/api/users/magic-link/verify?lang=${lang}"><input type="hidden" name="token" value="${esc(token)}"><button type="submit">${t.confirmBtn}</button></form>`,
      )
    },
  },
  {
    path: '/magic-link/verify',
    method: 'post',
    handler: async (req) => {
      const lang = langOf(req)
      const b = await readBody(req)
      const result = await consumeLoginToken(req.payload, String(b.token ?? ''), req)
      if (!result.ok) {
        const t = T[lang]
        return page(
          lang,
          t.failTitle,
          `<h1>${t.failTitle}</h1><p>${t.failText}</p><a class="btn" href="/">${t.back}</a>`,
          400,
        )
      }
      return new Response(null, {
        status: 303,
        headers: {
          location: result.redirect,
          'set-cookie': result.cookie,
          'cache-control': 'no-store',
        },
      })
    },
  },
]
