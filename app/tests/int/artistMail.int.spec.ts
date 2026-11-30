import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { inquiryAnswered } from '@/collections/inquiryAnswered'
import { inquirySubmit } from '@/collections/inquirySubmit'
import {
  answeredLink,
  answeredToken,
  answeredTokenValid,
  sendArtistReminders,
} from '@/lib/inquiryMail'
import { loadTodo } from '@/lib/todo'

import { captureMail, resetDb, testPayload } from './helpers'

let payload: Payload
let artist: number
let workId: number
let interessent: any
const HOUR = 3_600_000
const [getAnswered, postAnswered] = inquiryAnswered

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  artist = (
    await payload.create({ collection: 'artists', data: { name: 'Eva', _status: 'published' } })
  ).id
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: 'eva@example.org', role: 'kuenstler', name: 'Eva Maler', artist } as never,
  })
  interessent = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: {
      email: 'sam@example.org',
      role: 'interessent',
      name: 'Sam Sammler',
      interestRole: 'sammler',
    } as never,
  })
  const img = await payload.create({
    collection: 'media',
    data: { alt: 'Test' },
    filePath: path.resolve(process.cwd(), 'tests/fixtures', 'hoch-900x1600.jpg'),
  })
  workId = (
    await payload.create({
      collection: 'works',
      data: {
        artist,
        title: 'Blau',
        year: 2026,
        altText: 'x',
        walls: [{ blockType: 'einzelwerk', image: img.id }],
        _status: 'published',
      } as never,
    })
  ).id
})

const submit = async () => {
  const sent = captureMail(payload)
  const res = (await inquirySubmit.handler({
    payload,
    user: interessent,
    json: async () => ({
      work: workId,
      message: 'Ich interessiere mich.',
      startedAt: Date.now() - 10_000,
    }),
  } as never)) as Response
  expect(res.status).toBe(200)
  const q = (await payload.find({ collection: 'inquiries', limit: 1, sort: '-createdAt' })).docs[0]
  return { sent, q }
}

const req = (url: string, method: 'GET' | 'POST', form?: Record<string, string>) =>
  ({
    payload,
    method,
    url,
    headers: new Headers(),
    formData: async () => new Map(Object.entries(form ?? {})),
  }) as never

const linkParts = (link: string) => {
  const u = new URL(link)
  return { i: u.searchParams.get('i')!, t: u.searchParams.get('t')! }
}

describe('Anfrage-Mail an die Künstler*in', () => {
  it('ist in Du-Form, nennt Werk und Anfrageart und enthält den Knopf „Beantwortet"', async () => {
    const { sent, q } = await submit()
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('eva@example.org')
    expect(sent[0].text).toContain('Hallo Eva Maler,')
    expect(sent[0].text).toContain('Antworte einfach auf diese E-Mail')
    expect(sent[0].text).not.toMatch(/Antworten Sie|Ihre/)
    expect(sent[0].text).toContain(answeredLink(q.id))
  })
})

describe('Knopf „Beantwortet"', () => {
  it('Link ist an die Anfrage gebunden und nicht fälschbar', async () => {
    expect(answeredTokenValid(1, answeredToken(1))).toBe(true)
    expect(answeredTokenValid(2, answeredToken(1))).toBe(false)
    expect(answeredTokenValid(1, 'quatsch')).toBe(false)
    expect(answeredTokenValid(1, '')).toBe(false)
  })

  it('Öffnen des Links ändert nichts, erst der zweite Klick setzt „beantwortet"', async () => {
    const { q } = await submit()
    const { i, t } = linkParts(answeredLink(q.id))
    const url = `http://x/api/inquiries/answered?i=${i}&t=${t}`

    const page = (await getAnswered.handler(req(url, 'GET'))) as Response
    expect(page.status).toBe(200)
    expect(await page.text()).toContain('<form method="post"')
    expect((await payload.findByID({ collection: 'inquiries', id: q.id })).status).toBe(
      'weitergeleitet',
    )

    const done = (await postAnswered.handler(req(url, 'POST', { i, t }))) as Response
    expect(done.status).toBe(200)
    const after = await payload.findByID({ collection: 'inquiries', id: q.id })
    expect(after.status).toBe('beantwortet')
    expect(after.answeredAt).toBeTruthy()
  })

  it('wird als Handlung der Künstler*in protokolliert, nicht als Automatik', async () => {
    const { q } = await submit()
    const { i, t } = linkParts(answeredLink(q.id))
    await postAnswered.handler(req('http://x/api/inquiries/answered', 'POST', { i, t }))
    const log = await payload.find({ collection: 'activity-log', sort: 'createdAt' })
    expect(log.docs.map((d) => d.actor)).toEqual(['auto', 'kuenstler'])
    expect(log.docs[1]).toMatchObject({ to: 'beantwortet', outcome: 'beantwortet' })
  })

  it('falscher oder fremder Link: 400 und nichts geändert', async () => {
    const { q } = await submit()
    const bad = (await postAnswered.handler(
      req('http://x/api/inquiries/answered', 'POST', { i: String(q.id), t: 'falsch' }),
    )) as Response
    expect(bad.status).toBe(400)
    expect(
      (await getAnswered.handler(req('http://x/api/inquiries/answered?i=abc&t=x', 'GET'))).status,
    ).toBe(400)
    expect((await payload.findByID({ collection: 'inquiries', id: q.id })).status).toBe(
      'weitergeleitet',
    )
  })

  it('ändert keine Anfrage, die nicht mehr „weitergeleitet" ist (verkauft, Spam)', async () => {
    const { q } = await submit()
    await payload.update({ collection: 'inquiries', id: q.id, data: { status: 'verkauft' } })
    const { i, t } = linkParts(answeredLink(q.id))
    await postAnswered.handler(req('http://x/api/inquiries/answered', 'POST', { i, t }))
    expect((await payload.findByID({ collection: 'inquiries', id: q.id })).status).toBe('verkauft')
  })
})

describe('Erinnerung an die Künstler*in', () => {
  const later = (h: number) => new Date(Date.now() + h * HOUR)

  it('erst nach 48 Stunden, einmal, in Du-Form, mit Knopf', async () => {
    const { sent, q } = await submit()
    sent.length = 0
    expect(await sendArtistReminders(payload, later(47))).toEqual({ sent: 0 })
    expect(await sendArtistReminders(payload, later(49))).toEqual({ sent: 1 })
    expect(sent[0].to).toBe('eva@example.org')
    expect(sent[0].subject).toBe('Anfrage zu „Blau": schon geantwortet?')
    expect(sent[0].text).toContain('Hallo Eva Maler,')
    expect(sent[0].text).toContain('Sam Sammler')
    expect(sent[0].text).toContain(answeredLink(q.id))
    // nie ein zweites Mal
    expect(await sendArtistReminders(payload, later(100))).toEqual({ sent: 0 })
    expect(sent).toHaveLength(1)
  })

  it('nicht bei beantworteten, verkauften oder zurückgehaltenen Anfragen', async () => {
    const { sent, q } = await submit()
    sent.length = 0
    await payload.update({ collection: 'inquiries', id: q.id, data: { status: 'beantwortet' } })
    expect(await sendArtistReminders(payload, later(60))).toEqual({ sent: 0 })
    await payload.update({ collection: 'inquiries', id: q.id, data: { status: 'zur-pruefung' } })
    expect(await sendArtistReminders(payload, later(60))).toEqual({ sent: 0 })
    expect(sent).toHaveLength(0)
  })

  it('ohne Adresse der Künstler*in nichts verschicken, der Fall bleibt im Redaktionsbereich überfällig', async () => {
    const { q } = await submit()
    await payload.delete({
      collection: 'users',
      where: { role: { equals: 'kuenstler' } },
      overrideAccess: true,
    })
    const sent = captureMail(payload)
    expect(await sendArtistReminders(payload, later(60))).toEqual({ sent: 0 })
    expect(sent).toHaveLength(0)
    const v = await loadTodo(payload, later(60))
    expect(v.todo.find((t) => t.id === String(q.id))?.overdue).toBe(true)
  })

  it('läuft als Aufgabe der Warteschlange', async () => {
    await submit()
    // frühere Weiterleitung vortäuschen
    await payload.update({
      collection: 'inquiries',
      where: { status: { equals: 'weitergeleitet' } },
      data: { forwardedAt: new Date(Date.now() - 50 * HOUR).toISOString() },
    })
    const sent = captureMail(payload)
    await payload.jobs.queue({ task: 'erinnerung-kuenstler', input: {}, queue: 'tagesgeschaeft' })
    await payload.jobs.run({ queue: 'tagesgeschaeft' })
    expect(sent).toHaveLength(1)
    expect(sent[0].subject).toContain('schon geantwortet')
  })
})
