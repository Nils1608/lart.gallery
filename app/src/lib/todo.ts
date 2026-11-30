import type { Payload } from 'payload'

/** Nach so vielen Stunden ohne Antwort gilt eine weitergeleitete Anfrage als überfällig. */
export const OVERDUE_HOURS = 48
/** „Erledigt“ zeigt die letzten Tage. */
export const DONE_DAYS = 7

export type TodoItem = {
  key: string
  area: 'anfrage' | 'bewerbung'
  id: string
  title: string
  /** Was zu tun ist, in Worten fürs Team. */
  action: string
  since: string
  overdue: boolean
  /** Verdacht auf Spam: darf länger liegen, steht deshalb nach allem anderen und wird nie überfällig. */
  suspect?: boolean
  href: string
}

export type DoneItem = {
  key: string
  area: 'anfrage' | 'bewerbung'
  title: string
  outcome: string
  at: string
  href: string
}

export type TodoView = {
  todo: TodoItem[]
  done: DoneItem[]
  /** Anzahl der Anfragen, die von selbst weitergeleitet wurden (nur eine Zeile, kein Team-Aufwand). */
  autoCount: number
  days: number
}

const HOUR = 3_600_000

/**
 * „Heute zu tun“ und „Erledigt“ gegenübergestellt (Konzept, 30.11.2026).
 * Zu tun: sortiert nach Dringlichkeit, Überfälliges zuerst. Erledigt: nur, was das Team getan hat;
 * Automatik erscheint als eine Zählzeile.
 */
export async function loadTodo(
  payload: Payload,
  now: Date = new Date(),
  /** Zeitraum für „Erledigt"; Standard: die letzten sieben Tage bis jetzt */
  doneRange?: { from: Date; to: Date },
): Promise<TodoView> {
  const overdueBefore = new Date(now.getTime() - OVERDUE_HOURS * HOUR).toISOString()
  const doneSince = (
    doneRange?.from ?? new Date(now.getTime() - DONE_DAYS * 24 * HOUR)
  ).toISOString()

  const [inq, apps, log] = await Promise.all([
    payload.find({
      collection: 'inquiries',
      where: { status: { in: ['neu', 'zur-pruefung', 'weitergeleitet'] } },
      limit: 200,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'applications',
      where: { status: { in: ['hochgeladen', 'abstimmung'] } },
      limit: 200,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'activity-log',
      where: {
        and: [
          { createdAt: { greater_than_equal: doneSince } },
          ...(doneRange ? [{ createdAt: { less_than: doneRange.to.toISOString() } }] : []),
        ],
      },
      sort: '-createdAt',
      limit: 500,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
  ])

  const todo: TodoItem[] = []

  for (const q of inq.docs) {
    const title = q.subject || `Anfrage ${q.id}`
    const href = `/admin/collections/inquiries/${q.id}`
    if (q.status === 'neu') {
      todo.push({
        key: `i${q.id}`,
        area: 'anfrage',
        id: String(q.id),
        title,
        action: 'prüfen und weiterleiten',
        since: q.createdAt,
        overdue: false,
        href,
      })
    } else if (q.status === 'zur-pruefung') {
      todo.push({
        key: `i${q.id}`,
        area: 'anfrage',
        id: String(q.id),
        title,
        action: 'Verdacht prüfen: freigeben oder Spam',
        since: q.createdAt,
        overdue: false,
        suspect: true,
        href,
      })
    } else {
      const since = q.forwardedAt ?? q.createdAt
      if (since < overdueBefore) {
        todo.push({
          key: `i${q.id}`,
          area: 'anfrage',
          id: String(q.id),
          title,
          action: `noch ohne Antwort seit über ${OVERDUE_HOURS} Stunden: nachfassen`,
          since,
          overdue: true,
          href,
        })
      }
    }
  }

  for (const a of apps.docs) {
    const href = `/admin/collections/applications/${a.id}`
    todo.push({
      key: `b${a.id}`,
      area: 'bewerbung',
      id: String(a.id),
      title: a.name,
      action:
        a.status === 'hochgeladen'
          ? 'Unterlagen ansehen, Abstimmung ansetzen'
          : 'Abstimmung abschließen',
      since: a.updatedAt,
      overdue: false,
      href,
    })
  }

  // Überfälliges zuerst, dann das Älteste; Verdachtsfälle zuletzt.
  todo.sort(
    (x, y) =>
      Number(!!x.suspect) - Number(!!y.suspect) ||
      Number(y.overdue) - Number(x.overdue) ||
      x.since.localeCompare(y.since),
  )

  const done: DoneItem[] = []
  let autoCount = 0
  for (const e of log.docs) {
    if (e.actor === 'auto') {
      if (e.area === 'anfrage' && e.to === 'weitergeleitet') autoCount++
      continue
    }
    done.push({
      key: `l${e.id}`,
      area: e.area,
      title: e.title,
      outcome: e.outcome,
      at: e.createdAt,
      href: `/admin/collections/${e.area === 'anfrage' ? 'inquiries' : 'applications'}/${e.docId}`,
    })
  }

  return { todo, done, autoCount, days: DONE_DAYS }
}

/** Relative Zeit auf Deutsch („vor 3 Stunden“, „gestern“). */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const diff = now.getTime() - new Date(iso).getTime()
  const min = Math.max(0, Math.round(diff / 60_000))
  if (min < 2) return 'gerade eben'
  if (min < 60) return `vor ${min} Minuten`
  const h = Math.round(min / 60)
  if (h < 24) return h === 1 ? 'vor 1 Stunde' : `vor ${h} Stunden`
  const d = Math.floor(h / 24)
  if (d === 1) return 'gestern'
  return `vor ${d} Tagen`
}
