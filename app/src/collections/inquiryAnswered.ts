import type { Endpoint, PayloadRequest } from 'payload'

import { esc, page } from '@/auth/endpoints'
import { answeredTokenValid, saleTokenValid } from '@/lib/inquiryMail'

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

/**
 * Knöpfe „Verkauft" und „Nicht verkauft" in der Verkaufsabfrage. Gleiche Regeln wie oben:
 * Link nur für diese Anfrage und diese Antwort, erst der zweite Klick wirkt.
 * „Verkauft" setzt die Anfrage und das Werk auf verkauft (das Werk steht dann mit Kennzeichnung
 * Verkauft auf der Seite, ohne Kaufweg). „Nicht verkauft" schließt die Anfrage ohne Kauf ab.
 */
const readSale = async (req: PayloadRequest) => {
  const url = new URL(req.url || 'http://x')
  let i = url.searchParams.get('i') || ''
  let a = url.searchParams.get('a') || ''
  let t = url.searchParams.get('t') || ''
  if (req.method === 'POST') {
    try {
      const fd = await (req as unknown as Request).formData()
      i = String(fd.get('i') ?? i)
      a = String(fd.get('a') ?? a)
      t = String(fd.get('t') ?? t)
    } catch {
      /* Werte aus der Adresse */
    }
  }
  return { i, a, t, ok: /^\d+$/.test(i) && saleTokenValid(i, a, t) }
}

export const inquirySale: Endpoint[] = [
  {
    path: '/sale',
    method: 'get',
    handler: async (req) => {
      const { i, a, t, ok } = await readSale(req)
      if (!ok) return invalid()
      const sold = a === 'sold'
      return page(
        'de',
        sold ? 'Verkauft?' : 'Nicht verkauft?',
        `<h1>${sold ? 'Ist das Werk verkauft?' : 'Ist es nicht zum Verkauf gekommen?'}</h1>${sold ? '<p>Das Werk steht dann auf der Seite als verkauft.</p>' : ''}<form method="post" action="/api/inquiries/sale"><input type="hidden" name="i" value="${esc(i)}"><input type="hidden" name="a" value="${esc(a)}"><input type="hidden" name="t" value="${esc(t)}"><button type="submit">${sold ? 'Ja, verkauft →' : 'Ja, nicht verkauft →'}</button></form>`,
      )
    },
  },
  {
    path: '/sale',
    method: 'post',
    handler: async (req) => {
      const { i, a, ok } = await readSale(req)
      if (!ok) return invalid()
      const q = await req.payload
        .findByID({ collection: 'inquiries', id: Number(i), depth: 0, overrideAccess: true })
        .catch(() => null)
      if (!q) return invalid()
      const open = q.status === 'weitergeleitet' || q.status === 'beantwortet'
      const sold = a === 'sold'
      if (open) {
        const workId = typeof q.work === 'object' && q.work ? q.work.id : q.work
        await req.payload.update({
          collection: 'inquiries',
          id: q.id,
          data: { status: sold ? 'verkauft' : 'abgeschlossen' },
          overrideAccess: true,
          depth: 0,
          context: { actor: 'kuenstler' },
        })
        if (sold && workId) {
          const w = await req.payload
            .findByID({ collection: 'works', id: workId, depth: 0, overrideAccess: true })
            .catch(() => null)
          // Nur ein verfügbares Werk wird verkauft; ein unverkäufliches bleibt, wie es ist
          if (w?.availability === 'verfuegbar')
            await req.payload.update({
              collection: 'works',
              id: workId,
              data: { availability: 'verkauft' },
              overrideAccess: true,
              depth: 0,
            })
        }
      }
      const done = open || q.status === (sold ? 'verkauft' : 'abgeschlossen')
      return page(
        'de',
        'Danke',
        `<h1>${done ? 'Danke, vermerkt.' : 'Diese Anfrage ist nicht mehr offen.'}</h1>`,
      )
    },
  },
]
