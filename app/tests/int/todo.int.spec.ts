import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { loadTodo, OVERDUE_HOURS, relativeTime } from '@/lib/todo'

import { resetDb, testPayload } from './helpers'

let payload: Payload
let artist: number
let redaktion: any
let kuenstler: any

const HOUR = 3_600_000

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  const a = await payload.create({
    collection: 'artists',
    data: { name: 'A', _status: 'published' },
  })
  artist = a.id
  redaktion = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: 'r@example.org', role: 'redaktion', name: 'Rita' } as never,
  })
  kuenstler = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: 'k@example.org', role: 'kuenstler', name: 'Kai', artist } as never,
  })
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const application = (data: object) => payload.create({ collection: 'applications', data } as any)

const inquiry = (status: string, extra: object = {}) =>
  payload.create({
    collection: 'inquiries',
    data: { artist, message: 'Hallo', subject: `Anfrage ${status}`, status, ...extra } as never,
  })

describe('Protokoll', () => {
  it('schreibt Statuswechsel mit Wer, Von und Nach', async () => {
    const q = await inquiry('zur-pruefung')
    await payload.update({
      collection: 'inquiries',
      id: q.id,
      data: { status: 'weitergeleitet' },
      overrideAccess: false,
      user: redaktion,
    })
    const log = await payload.find({ collection: 'activity-log', sort: 'createdAt' })
    const last = log.docs.at(-1)!
    expect(last).toMatchObject({
      area: 'anfrage',
      from: 'zur-pruefung',
      to: 'weitergeleitet',
      actor: 'team',
      outcome: 'freigegeben',
    })
    expect(typeof last.user === 'object' ? last.user?.id : last.user).toBe(redaktion.id)
  })

  it('unterscheidet Team, Künstler*in und Automatik', async () => {
    const q = await inquiry('weitergeleitet') // Anlegen ohne Nutzer = Automatik
    await payload.update({
      collection: 'inquiries',
      id: q.id,
      data: { status: 'beantwortet' },
      overrideAccess: false,
      user: kuenstler,
    })
    const log = await payload.find({ collection: 'activity-log', sort: 'createdAt' })
    expect(log.docs.map((d) => d.actor)).toEqual(['auto', 'kuenstler'])
  })

  it('schreibt nichts, wenn der Stand gleich bleibt', async () => {
    const q = await inquiry('neu')
    await payload.update({ collection: 'inquiries', id: q.id, data: { message: 'neu formuliert' } })
    const log = await payload.find({ collection: 'activity-log' })
    expect(log.totalDocs).toBe(0)
  })

  it('protokolliert auch Bewerbungen', async () => {
    const a = await application({ name: 'Neu', email: 'n@example.org' })
    await payload.update({
      collection: 'applications',
      id: a.id,
      data: { status: 'aufgenommen' },
      overrideAccess: false,
      user: redaktion,
    })
    const log = await payload.find({ collection: 'activity-log' })
    expect(log.docs[0]).toMatchObject({
      area: 'bewerbung',
      to: 'aufgenommen',
      outcome: 'Zugang freigeschaltet',
    })
  })

  it('ist für Künstler*innen nicht lesbar und nicht änderbar', async () => {
    await inquiry('weitergeleitet')
    await expect(
      payload.find({ collection: 'activity-log', overrideAccess: false, user: kuenstler }),
    ).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'activity-log',
        overrideAccess: false,
        user: redaktion,
        data: { area: 'anfrage', docId: '1', title: 'x', to: 'spam', outcome: 'x', actor: 'team' },
      }),
    ).rejects.toThrow()
  })
})

describe('Heute zu tun / Erledigt', () => {
  it('Zu tun: Überfälliges zuerst, dann das Älteste; frisch Weitergeleitetes gehört nicht dazu', async () => {
    const now = new Date()
    await inquiry('neu')
    await inquiry('weitergeleitet', {
      forwardedAt: new Date(now.getTime() - 1 * HOUR).toISOString(),
    })
    const late = await inquiry('weitergeleitet', {
      forwardedAt: new Date(now.getTime() - (OVERDUE_HOURS + 5) * HOUR).toISOString(),
    })
    await application({ name: 'Bew', email: 'b@example.org', status: 'hochgeladen' })
    await application({ name: 'Fertig', email: 'f@example.org', status: 'aufgenommen' })

    const v = await loadTodo(payload, now)
    expect(v.todo).toHaveLength(3)
    expect(v.todo[0]).toMatchObject({ id: String(late.id), overdue: true })
    expect(v.todo.slice(1).every((t) => !t.overdue)).toBe(true)
  })

  it('Verdacht steht zuletzt und wird nie überfällig, auch wenn er alt ist', async () => {
    const now = new Date()
    await inquiry('zur-pruefung')
    await inquiry('neu')
    const v = await loadTodo(payload, new Date(now.getTime() + 30 * 24 * HOUR))
    expect(v.todo.map((t) => t.action.startsWith('Verdacht'))).toEqual([false, true])
    expect(v.todo.every((t) => !t.overdue)).toBe(true)
  })

  it('Erledigt: nur Team-Handlungen, Automatik als Zählung', async () => {
    const a = await inquiry('weitergeleitet')
    const b = await inquiry('weitergeleitet')
    await inquiry('zur-pruefung')
    await payload.update({
      collection: 'inquiries',
      id: a.id,
      data: { status: 'spam' },
      overrideAccess: false,
      user: redaktion,
    })
    await payload.update({
      collection: 'inquiries',
      id: b.id,
      data: { status: 'beantwortet' },
      overrideAccess: false,
      user: kuenstler,
    })
    const v = await loadTodo(payload)
    expect(v.autoCount).toBe(2)
    // Team (Spam) und Künstler*in (beantwortet) stehen in „Erledigt“, die Automatik nicht
    expect(v.done.map((d) => d.outcome).sort()).toEqual(['als Spam markiert', 'beantwortet'])
  })

  it('Erledigt zeigt nur die letzten sieben Tage', async () => {
    await inquiry('weitergeleitet')
    const v = await loadTodo(payload, new Date(Date.now() + 8 * 24 * HOUR))
    expect(v.autoCount).toBe(0)
  })
})

describe('relativeTime', () => {
  const now = new Date('2026-11-30T12:00:00Z')
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
  it('formuliert auf Deutsch', () => {
    expect(relativeTime(ago(30_000), now)).toBe('gerade eben')
    expect(relativeTime(ago(20 * 60_000), now)).toBe('vor 20 Minuten')
    expect(relativeTime(ago(HOUR), now)).toBe('vor 1 Stunde')
    expect(relativeTime(ago(3 * HOUR), now)).toBe('vor 3 Stunden')
    expect(relativeTime(ago(30 * HOUR), now)).toBe('gestern')
    expect(relativeTime(ago(72 * HOUR), now)).toBe('vor 3 Tagen')
  })
})
