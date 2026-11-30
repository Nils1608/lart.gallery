import type { Endpoint, PayloadRequest } from 'payload'

import { esc, page } from '@/auth/endpoints'
import { answeredTokenValid } from '@/lib/inquiryMail'

/**
 * Knopf „Beantwortet" in der Mail an die Künstler*in. Ohne Anmeldung, aber nur mit dem Link
 * aus der Mail (gilt nur für diese Anfrage). Erst der zweite Klick auf der Zwischenseite setzt
 * den Stand, weil Mail-Programme und Virenscanner Links oft vorab öffnen.
 */

const read = async (req: PayloadRequest) => {
  const url = new URL(req.url || 'http://x')
  let i = url.searchParams.get('i') || ''
  let t = url.searchParams.get('t') || ''
  if (req.method === 'POST') {
    try {
      const fd = await (req as unknown as Request).formData()
      i = String(fd.get('i') ?? i)
      t = String(fd.get('t') ?? t)
    } catch {
      /* Werte aus der Adresse */
    }
  }
  return { i, t, ok: /^\d+$/.test(i) && answeredTokenValid(i, t) }
}

const invalid = () =>
  page(
    'de',
    'Der Link gilt nicht',
    '<h1>Der Link gilt nicht</h1><p>Bitte öffne die Anfrage über den Link in der E-Mail oder schreib uns.</p>',
    400,
  )

export const inquiryAnswered: Endpoint[] = [
  {
    path: '/answered',
    method: 'get',
    handler: async (req) => {
      const { i, t, ok } = await read(req)
      if (!ok) return invalid()
      return page(
        'de',
        'Anfrage beantwortet?',
        `<h1>Hast du die Anfrage beantwortet?</h1><form method="post" action="/api/inquiries/answered"><input type="hidden" name="i" value="${esc(i)}"><input type="hidden" name="t" value="${esc(t)}"><button type="submit">Ja, beantwortet →</button></form>`,
      )
    },
  },
  {
    path: '/answered',
    method: 'post',
    handler: async (req) => {
      const { i, ok } = await read(req)
      if (!ok) return invalid()
      const q = await req.payload
        .findByID({ collection: 'inquiries', id: Number(i), depth: 0, overrideAccess: true })
        .catch(() => null)
      if (!q) return invalid()
      // Nur aus „weitergeleitet" heraus; bei anderen Ständen (verkauft, Spam, schon beantwortet) bleibt alles
      if (q.status === 'weitergeleitet') {
        await req.payload.update({
          collection: 'inquiries',
          id: q.id,
          data: { status: 'beantwortet' },
          overrideAccess: true,
          depth: 0,
          context: { actor: 'kuenstler' },
        })
      }
      const text =
        q.status === 'weitergeleitet' || q.status === 'beantwortet' || q.status === 'verkauft'
          ? 'Danke, vermerkt.'
          : 'Diese Anfrage ist nicht mehr offen.'
      return page('de', 'Danke', `<h1>${text}</h1>`)
    },
  },
]
