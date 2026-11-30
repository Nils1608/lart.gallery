import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { berlinDayStart, buildDailyMail, dailyMailRecipients, sendDailyMail } from '@/lib/dailyMail'
import { sql } from '@payloadcms/db-postgres'

import { captureMail, resetDb, testPayload } from './helpers'

let payload: Payload
let artist: number

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  artist = (
    await payload.create({ collection: 'artists', data: { name: 'A', _status: 'published' } })
  ).id
})

const user = (email: string, role: string, extra: object = {}) =>
  payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email, role, name: email, ...extra } as never,
  })

const inquiry = (status: string, extra: object = {}) =>
  payload.create({
    collection: 'inquiries',
    data: { artist, message: 'Hallo', subject: `Anfrage ${status}`, status, ...extra } as never,
  })

/** Setzt den Zeitpunkt der Protokolleinträge (Hooks schreiben „jetzt"). */
async function moveLogTo(at: Date) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (payload.db as any).drizzle
  await db.execute(sql.raw(`UPDATE "activity_log" SET "created_at" = '${at.toISOString()}'`))
}

describe('berlinDayStart', () => {
  it('Winter und Sommer, auch über die Zeitumstellung', () => {
    expect(berlinDayStart(new Date('2026-11-30T08:00:00Z')).toISOString()).toBe(
      '2026-11-29T23:00:00.000Z',
    )
    expect(berlinDayStart(new Date('2026-11-30T08:00:00Z'), -1).toISOString()).toBe(
      '2026-11-28T23:00:00.000Z',
    )
    expect(berlinDayStart(new Date('2026-07-15T08:00:00Z')).toISOString()).toBe(
      '2026-07-14T22:00:00.000Z',
    )
    // Sommerzeit beginnt am 29.3.2026 um 2 Uhr: der Tag hat 23 Stunden
    expect(berlinDayStart(new Date('2026-03-29T10:00:00Z')).toISOString()).toBe(
      '2026-03-28T23:00:00.000Z',
    )
    expect(berlinDayStart(new Date('2026-03-30T10:00:00Z')).toISOString()).toBe(
      '2026-03-29T22:00:00.000Z',
    )
    // Winterzeit beginnt am 25.10.2026 um 3 Uhr: der Tag hat 25 Stunden
    expect(berlinDayStart(new Date('2026-10-26T10:00:00Z')).toISOString()).toBe(
      '2026-10-25T23:00:00.000Z',
    )
  })
})

describe('Empfänger*innen', () => {
  it('Team, nicht Künstler*innen; Abwesende werden durch die Vertretung ersetzt, ohne Doppelte', async () => {
    const a = await user('nils@example.org', 'admin')
    const b = await user('rita@example.org', 'redaktion', { absent: true, deputy: a.id })
    await user('kai@example.org', 'kuenstler', { artist })
    await user('int@example.org', 'interessent')
    expect(await dailyMailRecipients(payload)).toEqual(['nils@example.org'])
    expect(b.id).toBeTruthy()
  })

  it('Abwesend ohne gültige Vertretung: bekommt niemand doppelt, das übrige Team schon', async () => {
    const a = await user('nils@example.org', 'admin')
    const away = await user('rita@example.org', 'redaktion', { absent: true })
    await user('sam@example.org', 'redaktion', { absent: true, deputy: away.id }) // Vertretung ebenfalls weg
    expect(await dailyMailRecipients(payload)).toEqual(['nils@example.org'])
    expect(a.id).toBeTruthy()
  })
})

describe('Tages-Mail', () => {
  const now = new Date('2026-12-01T06:00:00Z') // 7 Uhr in Berlin

  it('zeigt Zu tun heute und Erledigt gestern, aber nicht Erledigtes von früher oder heute', async () => {
    const admin = await user('nils@example.org', 'admin')
    const q1 = await inquiry('zur-pruefung')
    const q2 = await inquiry('weitergeleitet')
    await inquiry('neu')
    await payload.update({
      collection: 'inquiries',
      id: q1.id,
      data: { status: 'spam' },
      overrideAccess: false,
      user: admin,
    })
    await moveLogTo(new Date('2026-11-30T14:00:00Z')) // gestern
    await payload.update({
      collection: 'inquiries',
      id: q2.id,
      data: { status: 'abgeschlossen' },
      overrideAccess: false,
      user: admin,
    })
    // dieser Eintrag liegt „heute" und gehört in die Mail von morgen, nicht in die von heute
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = (payload.db as any).drizzle
    await db.execute(
      sql.raw(
        `UPDATE "activity_log" SET "created_at" = '2026-12-01T05:00:00Z' WHERE "outcome" = 'abgeschlossen'`,
      ),
    )

    const mail = await buildDailyMail(payload, now, 'https://lart.gallery')
    expect(mail).not.toBeNull()
    expect(mail!.subject).toBe("L'ART: 1 zu tun")
    expect(mail!.text).toContain('Heute zu tun: 1')
    expect(mail!.text).toContain('Gestern erledigt: 1')
    expect(mail!.text).toContain('als Spam markiert')
    expect(mail!.text).not.toContain('abgeschlossen (')
    expect(mail!.text).toContain('https://lart.gallery/admin/collections/inquiries/')
  })

  it('Automatik steht als eine Zeile, nicht einzeln', async () => {
    await user('nils@example.org', 'admin')
    await inquiry('weitergeleitet')
    await inquiry('weitergeleitet')
    await moveLogTo(new Date('2026-11-30T10:00:00Z'))
    const mail = await buildDailyMail(payload, now)
    expect(mail!.text).toContain('2 Anfragen sind gestern von selbst weitergeleitet worden.')
    expect(mail!.text).toContain('Gestern erledigt: 0')
  })

  it('Überfälliges steht im Betreff', async () => {
    await user('nils@example.org', 'admin')
    await inquiry('weitergeleitet', { forwardedAt: new Date('2026-11-25T10:00:00Z').toISOString() })
    const mail = await buildDailyMail(payload, now)
    expect(mail!.subject).toBe("L'ART: 1 zu tun, 1 überfällig")
    expect(mail!.text).toContain('überfällig, seit')
  })

  it('an einem leeren Tag wird nichts verschickt', async () => {
    await user('nils@example.org', 'admin')
    const sent = captureMail(payload)
    expect(await buildDailyMail(payload, now)).toBeNull()
    expect(await sendDailyMail(payload, now)).toEqual({ sent: 0, skipped: 'empty' })
    expect(sent).toHaveLength(0)
  })

  it('verschickt an jede Adresse einmal und pro Tag nur einmal', async () => {
    await user('nils@example.org', 'admin')
    await user('rita@example.org', 'redaktion')
    await inquiry('neu')
    const sent = captureMail(payload)
    const first = await sendDailyMail(payload, now)
    expect(first).toEqual({ sent: 2 })
    expect(sent.map((m) => m.to).sort()).toEqual(['nils@example.org', 'rita@example.org'])
    expect(await sendDailyMail(payload, now)).toEqual({ sent: 0, skipped: 'already' })
    expect(sent).toHaveLength(2)
    // am nächsten Tag wieder
    expect((await sendDailyMail(payload, new Date('2026-12-02T06:00:00Z'))).sent).toBe(2)
  })

  it('ohne Empfänger*in wird der Tag nicht als erledigt vermerkt', async () => {
    await inquiry('neu')
    expect(await sendDailyMail(payload, now)).toEqual({ sent: 0, skipped: 'no-recipients' })
    await user('nils@example.org', 'admin')
    captureMail(payload)
    expect((await sendDailyMail(payload, now)).sent).toBe(1)
  })
})

describe('Warteschlange', () => {
  it('die Aufgabe „tages-mail" läuft über Payload und verschickt die Mail', async () => {
    await user('nils@example.org', 'admin')
    await inquiry('neu')
    const sent = captureMail(payload)
    await payload.jobs.queue({ task: 'tages-mail', input: {}, queue: 'tagesgeschaeft' })
    const res = await payload.jobs.run({ queue: 'tagesgeschaeft' })
    expect(
      res.jobStatus && Object.values(res.jobStatus).every((s) => !s.status.includes('error')),
    ).toBeTruthy()
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('nils@example.org')
  })
})
