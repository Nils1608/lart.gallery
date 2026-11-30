import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { sendDailyMail } from '@/lib/dailyMail'
import { notifyOverdue, notifyReview, REVIEW_MAIL_GAP_MINUTES } from '@/lib/instantMail'

import { captureMail, resetDb, testPayload } from './helpers'

let payload: Payload
let artist: number
const MIN = 60_000
const HOUR = 3_600_000

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  artist = (
    await payload.create({ collection: 'artists', data: { name: 'A', _status: 'published' } })
  ).id
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: 'nils@example.org', role: 'admin', name: 'Nils' } as never,
  })
})

const inquiry = (status: string, extra: object = {}) =>
  payload.create({
    collection: 'inquiries',
    data: { artist, message: 'Hallo', subject: `Anfrage ${status}`, status, ...extra } as never,
  })

const queued = async (task: string) =>
  (
    await payload.find({
      collection: 'payload-jobs',
      where: { taskSlug: { equals: task } },
      depth: 0,
    })
  ).totalDocs

describe('Sofort-Mail: Zur Prüfung', () => {
  it('eine Anfrage zur Prüfung reiht die Mail ein, normale Anfragen nicht', async () => {
    await inquiry('weitergeleitet')
    await inquiry('spam')
    expect(await queued('sofort-mail-pruefung')).toBe(0)
    await inquiry('zur-pruefung', { reviewReason: 'Anfrage von Galerist*in' })
    expect(await queued('sofort-mail-pruefung')).toBe(1)
  })

  it('verschickt eine Mail mit Grund und Link, ohne die Nachricht der Anfrage', async () => {
    await inquiry('zur-pruefung', {
      reviewReason: 'Anfrage von Galerist*in',
      message: 'GEHEIMER TEXT',
    })
    const sent = captureMail(payload)
    const r = await notifyReview(payload)
    expect(r).toMatchObject({ sent: 1, cases: 1 })
    expect(sent[0].subject).toBe("L'ART: 1 Anfrage zur Prüfung")
    expect(sent[0].text).toContain('Anfrage von Galerist*in')
    expect(sent[0].text).toContain('/admin/collections/inquiries/')
    expect(sent[0].text).not.toContain('GEHEIMER TEXT')
  })

  it('meldet jeden Fall nur einmal', async () => {
    await inquiry('zur-pruefung')
    const sent = captureMail(payload)
    await notifyReview(payload)
    const again = await notifyReview(payload, new Date(Date.now() + HOUR))
    expect(again).toEqual({ sent: 0, cases: 0 })
    expect(sent).toHaveLength(1)
  })

  it('Flut: mehrere Fälle in einer Mail, weitere erst nach dem Mindestabstand', async () => {
    for (let i = 0; i < 25; i++) await inquiry('zur-pruefung')
    const sent = captureMail(payload)
    const t0 = new Date()
    expect((await notifyReview(payload, t0)).cases).toBe(25)
    expect(sent).toHaveLength(1)
    expect(sent[0].subject).toBe("L'ART: 25 Anfragen zur Prüfung")
    expect(sent[0].text).toContain('… und 5 weitere')

    await inquiry('zur-pruefung')
    const soon = new Date(t0.getTime() + 5 * MIN)
    const r = await notifyReview(payload, soon)
    expect(r.sent).toBe(0)
    expect(r.retryAt?.getTime()).toBe(t0.getTime() + REVIEW_MAIL_GAP_MINUTES * MIN)
    expect(sent).toHaveLength(1)

    const later = new Date(t0.getTime() + REVIEW_MAIL_GAP_MINUTES * MIN)
    expect((await notifyReview(payload, later)).sent).toBe(1)
    expect(sent).toHaveLength(2)
  })

  it('läuft über die Warteschlange und holt Wartendes später nach', async () => {
    await inquiry('zur-pruefung')
    const sent = captureMail(payload)
    await payload.jobs.run({ queue: 'tagesgeschaeft' })
    expect(sent).toHaveLength(1)
    await inquiry('zur-pruefung') // gleich danach: wartet auf den Mindestabstand
    await payload.jobs.run({ queue: 'tagesgeschaeft' })
    expect(sent).toHaveLength(1)
    // eine spätere Wiederholung ist vorgemerkt
    const pending = await payload.find({
      collection: 'payload-jobs',
      where: {
        and: [{ taskSlug: { equals: 'sofort-mail-pruefung' } }, { completedAt: { exists: false } }],
      },
      depth: 0,
    })
    expect(
      pending.docs.some((j) => j.waitUntil && new Date(j.waitUntil).getTime() > Date.now()),
    ).toBe(true)
  })
})

describe('Sofort-Mail: überfällig', () => {
  const now = new Date()
  const late = () => new Date(now.getTime() - 50 * HOUR).toISOString()

  it('meldet frisch Überfälliges einmal, nicht Frisches, nicht Verdacht', async () => {
    await inquiry('weitergeleitet', { forwardedAt: late() })
    await inquiry('weitergeleitet', { forwardedAt: new Date(now.getTime() - HOUR).toISOString() })
    await inquiry('zur-pruefung')
    const sent = captureMail(payload)
    expect(await notifyOverdue(payload, now)).toMatchObject({ sent: 1, cases: 1 })
    expect(sent[0].subject).toBe("L'ART: 1 Anfrage überfällig")
    expect(await notifyOverdue(payload, now)).toEqual({ sent: 0, cases: 0 })
    expect(sent).toHaveLength(1)
  })

  it('bündelt mehrere in einer Mail', async () => {
    await inquiry('weitergeleitet', { forwardedAt: late() })
    await inquiry('weitergeleitet', { forwardedAt: late() })
    const sent = captureMail(payload)
    await notifyOverdue(payload, now)
    expect(sent).toHaveLength(1)
    expect(sent[0].subject).toBe("L'ART: 2 Anfragen überfällig")
  })

  it('was die Tages-Mail schon als überfällig nennt, kommt nicht noch einmal', async () => {
    await inquiry('weitergeleitet', { forwardedAt: late() })
    const sent = captureMail(payload)
    await sendDailyMail(payload, now)
    expect(sent).toHaveLength(1)
    expect(await notifyOverdue(payload, now)).toEqual({ sent: 0, cases: 0 })
    expect(sent).toHaveLength(1)
  })

  it('ohne Empfänger*in bleibt der Fall ungemeldet, damit er später nicht verloren geht', async () => {
    await payload.delete({
      collection: 'users',
      where: { role: { equals: 'admin' } },
      overrideAccess: true,
    })
    await inquiry('weitergeleitet', { forwardedAt: late() })
    expect(await notifyOverdue(payload, now)).toEqual({ sent: 0, cases: 1 })
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'neu@example.org', role: 'admin', name: 'N' } as never,
    })
    captureMail(payload)
    expect((await notifyOverdue(payload, now)).sent).toBe(1)
  })
})
