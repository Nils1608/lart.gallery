import type { Payload } from 'payload'

import { isTeam } from '@/access/roles'

import { type DoneItem, loadTodo, relativeTime, type TodoItem } from './todo'

const TZ = 'Europe/Berlin'
const HOUR = 3_600_000

/** Beginn des Kalendertags (Berlin) um `dayOffset` Tage verschoben, als Zeitpunkt. */
export function berlinDayStart(now: Date, dayOffset = 0): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now) // 2026-11-30
  const [y, m, d] = parts.split('-').map(Number)
  // Mitternacht Berlin als UTC finden: Abweichung der Zeitzone an diesem Tag bestimmen
  const guess = Date.UTC(y, m - 1, d + dayOffset, 0, 0, 0)
  const offset = tzOffsetMs(new Date(guess + 12 * HOUR)) // Offset mittags des Tages, stabil gegen Umstellung um 2 bis 3 Uhr
  const start = new Date(guess - offset)
  // Sommerzeit-Umstellung liegt nach Mitternacht: Offset am Tagesanfang prüfen
  const real = tzOffsetMs(start)
  return real === offset ? start : new Date(guess - real)
}

function tzOffsetMs(at: Date): number {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at)
  const g = (t: string) => Number(f.find((p) => p.type === t)!.value)
  const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'))
  return asUtc - at.getTime()
}

/**
 * Empfänger*innen der Tages-Mail: Team (Admin und Redaktion). Wer als abwesend markiert ist,
 * bekommt sie nicht; sie geht an die Vertretung (Konzept „Stellvertretung"). Ohne gültige
 * Vertretung bekommt sie das übrige Team. Jede Adresse höchstens einmal.
 */
export async function dailyMailRecipients(payload: Payload): Promise<string[]> {
  const users = await payload.find({
    collection: 'users',
    where: { role: { in: ['admin', 'redaktion'] } },
    limit: 200,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const team = users.docs.filter((u) => isTeam(u))
  const byId = new Map(team.map((u) => [u.id, u]))
  const out = new Set<string>()
  for (const u of team) {
    if (!u.absent) {
      out.add(u.email)
      continue
    }
    const depId = typeof u.deputy === 'object' && u.deputy ? u.deputy.id : u.deputy
    const dep = depId !== null && depId !== undefined ? byId.get(depId as number) : undefined
    if (dep && !dep.absent) out.add(dep.email)
  }
  return [...out]
}

const AREA = { anfrage: 'Anfrage', bewerbung: 'Bewerbung' } as const

const line = (
  area: 'anfrage' | 'bewerbung',
  title: string,
  what: string,
  when: string,
  href: string,
) => `• ${AREA[area]}: ${title} – ${what} (${when})\n  ${href}`

/**
 * Baut die Tages-Mail: dieselbe Gegenüberstellung wie im Admin, „Zu tun" heute und
 * „Erledigt" gestern. Gibt null zurück, wenn beides leer ist (dann wird nichts verschickt).
 */
export async function buildDailyMail(
  payload: Payload,
  now: Date = new Date(),
  baseUrl = process.env.SERVER_URL || 'http://localhost:3000',
): Promise<{
  subject: string
  text: string
  todo: number
  done: number
  overdueIds: string[]
} | null> {
  const from = berlinDayStart(now, -1)
  const to = berlinDayStart(now, 0)
  const v = await loadTodo(payload, now, { from, to })
  if (!v.todo.length && !v.done.length && !v.autoCount) return null

  const abs = (href: string) => `${baseUrl.replace(/\/$/, '')}${href}`
  const todoLine = (t: TodoItem) =>
    line(
      t.area,
      t.title,
      t.action,
      `${t.overdue ? 'überfällig, ' : ''}seit ${relativeTime(t.since, now).replace(/^vor /, '')}`,
      abs(t.href),
    )
  const doneLine = (d: DoneItem) =>
    line(d.area, d.title, d.outcome, relativeTime(d.at, now), abs(d.href))

  const overdue = v.todo.filter((t) => t.overdue).length
  const head = v.todo.length
    ? `Heute zu tun: ${v.todo.length}${overdue ? ` (davon ${overdue} überfällig)` : ''}`
    : 'Heute zu tun: nichts offen'
  const parts = [head, '', ...(v.todo.length ? v.todo.map(todoLine) : []), '']
  parts.push(`Gestern erledigt: ${v.done.length}`, '')
  if (v.done.length) parts.push(...v.done.map(doneLine), '')
  if (v.autoCount)
    parts.push(
      v.autoCount === 1
        ? '1 Anfrage ist gestern von selbst weitergeleitet worden.'
        : `${v.autoCount} Anfragen sind gestern von selbst weitergeleitet worden.`,
      '',
    )
  parts.push(`Redaktionsbereich: ${abs('/admin')}`)

  const subject = overdue
    ? `L'ART: ${v.todo.length} zu tun, ${overdue} überfällig`
    : v.todo.length
      ? `L'ART: ${v.todo.length} zu tun`
      : "L'ART: nichts offen"
  return {
    subject,
    text: parts.join('\n'),
    todo: v.todo.length,
    done: v.done.length,
    overdueIds: v.todo.filter((t) => t.overdue && t.area === 'anfrage').map((t) => t.id),
  }
}

/**
 * Verschickt die Tages-Mail an das Team. Pro Tag höchstens einmal (Merker im Speicher von Payload),
 * damit ein doppelter Lauf, etwa nach einem Neustart, keine zweite Mail auslöst.
 */
export async function sendDailyMail(
  payload: Payload,
  now: Date = new Date(),
): Promise<{ sent: number; skipped?: 'already' | 'empty' | 'no-recipients' }> {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now)
  const key = `daily-mail:${day}`
  if (await payload.kv.get(key)) return { sent: 0, skipped: 'already' }

  const mail = await buildDailyMail(payload, now)
  if (!mail) return { sent: 0, skipped: 'empty' }
  const to = await dailyMailRecipients(payload)
  if (!to.length) return { sent: 0, skipped: 'no-recipients' }

  await payload.kv.set(key, true)
  // Was in der Tages-Mail als überfällig steht, braucht keine zweite Mail
  for (const id of mail.overdueIds) await payload.kv.set(`overdue-mail:${id}`, true)
  let sent = 0
  for (const address of to) {
    try {
      await payload.sendEmail({ to: address, subject: mail.subject, text: mail.text })
      sent++
    } catch (err) {
      payload.logger.error({ err, to: address }, 'Tages-Mail konnte nicht verschickt werden')
    }
  }
  return { sent }
}
