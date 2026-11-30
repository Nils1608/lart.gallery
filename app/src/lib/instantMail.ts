import type { Payload } from 'payload'

import { dailyMailRecipients } from './dailyMail'
import { loadTodo, relativeTime } from './todo'

/**
 * Sofort-Mails ans Team (Konzept „Automatik und Benachrichtigung"): nur bei Anfragen
 * „Zur Prüfung" und bei überfälligen Fristen. Alles andere steht in der Tages-Mail.
 *
 * Schutz vor Mail-Flut: Es gibt höchstens eine Sofort-Mail pro Anlass und Zeitfenster, mehrere
 * Fälle werden in einer Mail gebündelt, und jeder Fall wird nur einmal gemeldet.
 */

/** Zwischen zwei Mails „Zur Prüfung" liegen mindestens so viele Minuten. */
export const REVIEW_MAIL_GAP_MINUTES = 15
/** Mehr Zeilen als so viele stehen nicht in einer Mail; der Rest wird gezählt. */
const MAX_LINES = 20

const base = () => (process.env.SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

async function send(payload: Payload, subject: string, text: string): Promise<number> {
  const to = await dailyMailRecipients(payload)
  let sent = 0
  for (const address of to) {
    try {
      await payload.sendEmail({ to: address, subject, text })
      sent++
    } catch (err) {
      payload.logger.error({ err, to: address }, 'Sofort-Mail konnte nicht verschickt werden')
    }
  }
  return sent
}

const lines = (rows: string[]) =>
  rows.length > MAX_LINES
    ? [...rows.slice(0, MAX_LINES), `… und ${rows.length - MAX_LINES} weitere`]
    : rows

/**
 * Meldet neue Anfragen „Zur Prüfung" (bisher nur von Galerist*innen). Gibt an, ob etwas verschickt
 * wurde, ob noch Fälle auf die nächste Mail warten (`retryAt`) und wie viele Adressen es erhielten.
 */
export async function notifyReview(
  payload: Payload,
  now: Date = new Date(),
): Promise<{ sent: number; cases: number; retryAt?: Date }> {
  const found = await payload.find({
    collection: 'inquiries',
    where: { status: { equals: 'zur-pruefung' } },
    sort: 'createdAt',
    limit: 200,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const fresh: typeof found.docs = []
  for (const q of found.docs) if (!(await payload.kv.get(`review-mail:${q.id}`))) fresh.push(q)
  if (!fresh.length) return { sent: 0, cases: 0 }

  const last = await payload.kv.get<number>('review-mail:last')
  if (typeof last === 'number') {
    const next = last + REVIEW_MAIL_GAP_MINUTES * 60_000
    if (now.getTime() < next) return { sent: 0, cases: fresh.length, retryAt: new Date(next) }
  }

  const to = await dailyMailRecipients(payload)
  if (!to.length) return { sent: 0, cases: fresh.length }

  // Zuerst vermerken, dann senden: lieber eine Mail zu wenig als eine Schleife von Mails
  await payload.kv.set('review-mail:last', now.getTime())
  for (const q of fresh) await payload.kv.set(`review-mail:${q.id}`, true)

  const rows = fresh.map(
    (q) =>
      `• ${q.subject || `Anfrage ${q.id}`} – ${q.reviewReason || 'zur Prüfung'}\n  ${base()}/admin/collections/inquiries/${q.id}`,
  )
  const subject =
    fresh.length === 1
      ? "L'ART: 1 Anfrage zur Prüfung"
      : `L'ART: ${fresh.length} Anfragen zur Prüfung`
  const text = [
    fresh.length === 1
      ? 'Eine Anfrage wartet auf Ihre Prüfung. Sie ist noch nicht an die Künstler*in gegangen.'
      : `${fresh.length} Anfragen warten auf Ihre Prüfung. Sie sind noch nicht an die Künstler*innen gegangen.`,
    '',
    ...lines(rows),
    '',
    `Redaktionsbereich: ${base()}/admin`,
  ].join('\n')
  return { sent: await send(payload, subject, text), cases: fresh.length }
}

/**
 * Meldet Anfragen, die gerade überfällig geworden sind (weitergeleitet, nach 48 Stunden ohne
 * Antwort). Jede Anfrage wird einmal gemeldet; die Tages-Mail zählt als Meldung.
 */
export async function notifyOverdue(
  payload: Payload,
  now: Date = new Date(),
): Promise<{ sent: number; cases: number }> {
  const v = await loadTodo(payload, now)
  const fresh = []
  for (const t of v.todo)
    if (t.overdue && t.area === 'anfrage' && !(await payload.kv.get(`overdue-mail:${t.id}`)))
      fresh.push(t)
  if (!fresh.length) return { sent: 0, cases: 0 }

  const to = await dailyMailRecipients(payload)
  if (!to.length) return { sent: 0, cases: fresh.length }
  for (const t of fresh) await payload.kv.set(`overdue-mail:${t.id}`, true)

  const rows = fresh.map(
    (t) =>
      `• ${t.title} – seit ${relativeTime(t.since, now).replace(/^vor /, '')} ohne Antwort\n  ${base()}${t.href}`,
  )
  const subject =
    fresh.length === 1
      ? "L'ART: 1 Anfrage überfällig"
      : `L'ART: ${fresh.length} Anfragen überfällig`
  const text = [
    fresh.length === 1
      ? 'Eine weitergeleitete Anfrage ist seit über 48 Stunden unbeantwortet:'
      : `${fresh.length} weitergeleitete Anfragen sind seit über 48 Stunden unbeantwortet:`,
    '',
    ...lines(rows),
    '',
    `Redaktionsbereich: ${base()}/admin`,
  ].join('\n')
  return { sent: await send(payload, subject, text), cases: fresh.length }
}
