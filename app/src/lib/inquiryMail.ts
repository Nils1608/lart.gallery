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

export const answeredToken = (id: number | string) =>
  createHmac('sha256', key()).update(String(id)).digest('base64url')

export const answeredTokenValid = (id: number | string, token: string) => {
  const a = Buffer.from(answeredToken(id))
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const answeredLink = (id: number | string) =>
  `${base()}/api/inquiries/answered?i=${encodeURIComponent(String(id))}&t=${answeredToken(id)}`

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
      `${a.fromName} (${a.roleLabel || 'Rolle nicht angegeben'}, nicht geprüft) fragt zu „${a.workTitle}" an: ${TYPES[a.interestType] ?? a.interestType}.`,
      '',
      a.message,
      '',
      'Antworte einfach auf diese E-Mail, sie geht direkt an die Person.',
      'Wenn du geantwortet hast, sag uns kurz Bescheid:',
      `Beantwortet → ${a.answeredLink}`,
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
      `vor zwei Tagen hat dir ${a.fromName} über L'ART zu „${a.workTitle}" geschrieben. Wir sehen nicht, ob du schon geantwortet hast, denn du antwortest aus deinem eigenen Postfach.`,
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
