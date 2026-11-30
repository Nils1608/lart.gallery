import { createHmac, timingSafeEqual } from 'node:crypto'

import type { Payload } from 'payload'

/**
 * Mails an Künstler*innen zu einer Anfrage (Anrede „du", von Nils Dorn am 30.11.2026 gewählt;
 * Wortlaut ist noch Platzhalter). Der Knopf „Beantwortet" hängt an einem Link nur für diese eine
 * Anfrage: ohne Anmeldung, ohne Verfallsdatum, harmlos (setzt höchstens „beantwortet").
 */

const base = () => (process.env.SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

const TYPES: Record<string, string> = {
  kauf: 'Kauf',
  leihgabe: 'Leihgabe',
  ausstellung: 'Ausstellung',
  presse: 'Presse',
  sonstiges: 'Sonstiges',
}

/** Geheimnis für die Links; fällt auf PAYLOAD_SECRET zurück (getrennt abgeleitet). */
const key = () =>
  createHmac('sha256', process.env.PAYLOAD_SECRET || '')
    .update('inquiry-answered-v1')
    .digest()

const tokenFor = (scope: string, id: number | string) =>
  createHmac('sha256', key()).update(`${scope}:${id}`).digest('base64url')

const tokenOk = (scope: string, id: number | string, token: string) => {
  const a = Buffer.from(tokenFor(scope, id))
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const answeredToken = (id: number | string) => tokenFor('answered', id)
export const answeredTokenValid = (id: number | string, token: string) =>
  tokenOk('answered', id, token)

/** Antworten auf die Verkaufsabfrage: verkauft oder nicht verkauft. */
export type SaleAnswer = 'sold' | 'unsold'
export const saleTokenValid = (id: number | string, a: string, token: string) =>
  (a === 'sold' || a === 'unsold') && tokenOk(`sale-${a}`, id, token)
export const saleLink = (id: number | string, a: SaleAnswer) =>
  `${base()}/api/inquiries/sale?i=${encodeURIComponent(String(id))}&a=${a}&t=${tokenFor(`sale-${a}`, id)}`

export const answeredLink = (id: number | string) =>
  `${base()}/api/inquiries/answered?i=${encodeURIComponent(String(id))}&t=${answeredToken(id)}`

const SENTENCE: Record<string, string> = {
  kauf: 'möchte kaufen',
  leihgabe: 'fragt nach einer Leihgabe zu',
  ausstellung: 'fragt wegen einer Ausstellung zu',
  presse: 'fragt für die Presse zu',
  sonstiges: 'hat eine Frage zu',
}

const hello = (name?: string | null) => (name ? `Hallo ${name},` : 'Hallo,')

export function inquiryMailToArtist(a: {
  artistName?: string | null
  workTitle: string
  fromName: string
  roleLabel?: string
  interestType: string
  message: string
  answeredLink: string
}) {
  return {
    subject: `Anfrage zu „${a.workTitle}" über L'ART`,
    text: [
      hello(a.artistName),
      '',
      `${a.fromName}${a.roleLabel ? ` (Angabe: ${a.roleLabel})` : ''} ${SENTENCE[a.interestType] ?? 'hat eine Frage zu'} „${a.workTitle}".`,
      '',
      a.message,
      '',
      'Antworte einfach auf diese E-Mail, sie geht direkt an die Person.',
      'Wenn du geantwortet hast, sag uns kurz Bescheid:',
      `Ich habe geantwortet → ${a.answeredLink}`,
      '',
      "L'ART fragt nie nach Zahlungsdaten oder Passwörtern.",
    ].join('\n'),
  }
}

export function reminderMailToArtist(a: {
  artistName?: string | null
  workTitle: string
  fromName: string
  answeredLink: string
}) {
  return {
    subject: `Anfrage zu „${a.workTitle}": schon geantwortet?`,
    text: [
      hello(a.artistName),
      '',
      `vor etwa zwei Tagen hat dir ${a.fromName} über L'ART zu „${a.workTitle}" geschrieben. Wir sehen nicht, ob du schon geantwortet hast, denn du antwortest aus deinem eigenen Postfach.`,
      '',
      `Ich habe geantwortet → ${a.answeredLink}`,
      '',
      'Falls noch nicht: Antworte einfach auf die erste Mail, dann erreichst du die Person direkt. Wenn etwas unklar ist, schreib uns.',
      '',
      "Viele Grüße\nL'ART",
    ].join('\n'),
  }
}

/** Nach so vielen Stunden ohne „Beantwortet" erinnert lart.gallery die Künstler*in (einmal). */
export const REMINDER_AFTER_HOURS = 48

/**
 * Erinnert Künstler*innen einmal an Anfragen, die nach 48 Stunden nicht auf „beantwortet" stehen.
 * Gemerkt wird der Versand im Feld „Nachfassen gesendet am"; ohne Adresse passiert nichts
 * (die Anfrage wird dann im Redaktionsbereich überfällig).
 */
export async function sendArtistReminders(
  payload: Payload,
  now: Date = new Date(),
): Promise<{ sent: number }> {
  const before = new Date(now.getTime() - REMINDER_AFTER_HOURS * 3_600_000).toISOString()
  const due = await payload.find({
    collection: 'inquiries',
    where: {
      and: [
        { status: { equals: 'weitergeleitet' } },
        { forwardedAt: { less_than: before } },
        { followUpSentAt: { exists: false } },
      ],
    },
    limit: 100,
    depth: 1,
    pagination: false,
    overrideAccess: true,
  })
  let sent = 0
  for (const q of due.docs) {
    const artistId = typeof q.artist === 'object' && q.artist ? q.artist.id : q.artist
    if (!artistId) continue
    const owner = (
      await payload.find({
        collection: 'users',
        where: { artist: { equals: artistId } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
    if (!owner?.email) continue
    const work = typeof q.work === 'object' && q.work ? q.work : null
    // Zuerst vermerken, dann senden: lieber eine Erinnerung zu wenig als eine doppelte
    await payload.update({
      collection: 'inquiries',
      id: q.id,
      data: { followUpSentAt: now.toISOString() },
      overrideAccess: true,
      depth: 0,
    })
    try {
      await payload.sendEmail({
        to: owner.email,
        ...reminderMailToArtist({
          artistName: owner.name,
          workTitle: work?.title ?? 'deinem Werk',
          fromName: q.sharedContact?.name || 'eine Person',
          answeredLink: answeredLink(q.id),
        }),
      })
      sent++
    } catch (err) {
      payload.logger.error({ err, inquiry: q.id }, 'Erinnerung konnte nicht verschickt werden')
    }
  }
  return { sent }
}

/** Nach so vielen Tagen ohne Verkaufsmeldung fragt lart.gallery bei Kaufanfragen nach (einmal). */
export const SALE_QUERY_AFTER_DAYS = 28

export function saleQueryMailToArtist(a: {
  artistName?: string | null
  items: { workTitle: string; fromName: string; sold: string; unsold: string }[]
}) {
  const one = a.items.length === 1
  return {
    subject: one
      ? `Wie ist es bei „${a.items[0].workTitle}" ausgegangen?`
      : `Wie ist es bei ${a.items.length} Anfragen ausgegangen?`,
    text: [
      hello(a.artistName),
      '',
      one
        ? "vor etwa vier Wochen hat dir eine Person über L'ART zu einem Werk geschrieben. Ist daraus ein Verkauf geworden? Mit einem Klick trägst du das ein; ein verkauftes Werk steht auf der Seite als verkauft."
        : "vor etwa vier Wochen haben dir Personen über L'ART zu deinen Werken geschrieben. Ist daraus ein Verkauf geworden? Mit einem Klick hältst du es fest; ein verkauftes Werk steht auf der Seite als verkauft.",
      '',
      ...a.items.flatMap((it) => [
        `• „${it.workTitle}", Anfrage von ${it.fromName}`,
        `  Verkauft → ${it.sold}`,
        `  Nicht verkauft → ${it.unsold}`,
        '',
      ]),
      'Wenn ihr noch im Gespräch seid, musst du nichts tun. Wir fragen nur dieses eine Mal.',
      '',
      "Viele Grüße\nL'ART",
    ].join('\n'),
  }
}

/**
 * Fragt Künstler*innen einmal nach etwa vier Wochen, ob aus einer Kaufanfrage ein Verkauf wurde.
 * Eine Mail pro Künstler*in, auch bei mehreren Anfragen. Nur bei Werken, die noch „verfügbar" sind,
 * und nur bei Anfragen, die noch offen sind (weitergeleitet oder beantwortet).
 */
export async function sendSaleQueries(
  payload: Payload,
  now: Date = new Date(),
): Promise<{ sent: number; items: number }> {
  const before = new Date(now.getTime() - SALE_QUERY_AFTER_DAYS * 24 * 3_600_000).toISOString()
  const due = await payload.find({
    collection: 'inquiries',
    where: {
      and: [
        { status: { in: ['weitergeleitet', 'beantwortet'] } },
        { interestType: { equals: 'kauf' } },
        { forwardedAt: { less_than: before } },
        { saleQuerySentAt: { exists: false } },
        { work: { exists: true } },
      ],
    },
    limit: 200,
    depth: 1,
    pagination: false,
    overrideAccess: true,
  })

  const byArtist = new Map<number, typeof due.docs>()
  for (const q of due.docs) {
    const work = typeof q.work === 'object' && q.work ? q.work : null
    if (!work || work.availability !== 'verfuegbar') continue
    const artistId = typeof q.artist === 'object' && q.artist ? q.artist.id : q.artist
    if (!artistId) continue
    byArtist.set(artistId, [...(byArtist.get(artistId) ?? []), q])
  }

  let sent = 0
  let items = 0
  for (const [artistId, list] of byArtist) {
    const owner = (
      await payload.find({
        collection: 'users',
        where: { artist: { equals: artistId } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
    if (!owner?.email) continue
    // Zuerst vermerken, dann senden: lieber eine Abfrage zu wenig als eine doppelte
    for (const q of list)
      await payload.update({
        collection: 'inquiries',
        id: q.id,
        data: { saleQuerySentAt: now.toISOString() },
        overrideAccess: true,
        depth: 0,
      })
    try {
      await payload.sendEmail({
        to: owner.email,
        ...saleQueryMailToArtist({
          artistName: owner.name,
          items: list.map((q) => ({
            workTitle: (q.work as { title: string }).title,
            fromName: q.sharedContact?.name || 'eine Person',
            sold: saleLink(q.id, 'sold'),
            unsold: saleLink(q.id, 'unsold'),
          })),
        }),
      })
      sent++
      items += list.length
    } catch (err) {
      payload.logger.error(
        { err, artist: artistId },
        'Verkaufsabfrage konnte nicht verschickt werden',
      )
    }
  }
  return { sent, items }
}
