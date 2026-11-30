import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { inquirySale } from '@/collections/inquiryAnswered'
import { inquirySubmit } from '@/collections/inquirySubmit'
import { saleLink, saleTokenValid, sendSaleQueries } from '@/lib/inquiryMail'

import { captureMail, resetDb, testPayload } from './helpers'

let payload: Payload
let artist: number
let img: number
let interessent: any
const DAY = 24 * 3_600_000
const [getSale, postSale] = inquirySale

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
  img = (
    await payload.create({
      collection: 'media',
      data: { alt: 'Test' },
      filePath: path.resolve(process.cwd(), 'tests/fixtures', 'hoch-900x1600.jpg'),
    })
  ).id
})

const work = async (title: string, extra: object = {}) =>
  (
    await payload.create({
      collection: 'works',
      data: {
        artist,
        title,
        year: 2026,
        altText: 'x',
        walls: [{ blockType: 'einzelwerk', image: img }],
        _status: 'published',
        ...extra,
      } as never,
    })
  ).id

const ask = async (workId: number, interestType = 'kauf') => {
  const res = (await inquirySubmit.handler({
    payload,
    user: interessent,
    json: async () => ({
      work: workId,
      interestType,
      message: 'Ich interessiere mich.',
      startedAt: Date.now() - 10_000,
    }),
  } as never)) as Response
  expect(res.status).toBe(200)
  return (await payload.find({ collection: 'inquiries', limit: 1, sort: '-createdAt' })).docs[0]
}

const req = (url: string, method: 'GET' | 'POST', form?: Record<string, string>) =>
  ({
    payload,
    method,
    url,
    headers: new Headers(),
    formData: async () => new Map(Object.entries(form ?? {})),
  }) as never

const parts = (link: string) => {
  const u = new URL(link)
  return { i: u.searchParams.get('i')!, a: u.searchParams.get('a')!, t: u.searchParams.get('t')! }
}
const later = (d: number) => new Date(Date.now() + d * DAY)

describe('Verkaufsabfrage: wer und wann', () => {
  it('nach 28 Tagen, einmal, in Du-Form, mit beiden Knöpfen', async () => {
    const w = await work('Blau')
    const q = await ask(w)
    const sent = captureMail(payload)
    expect(await sendSaleQueries(payload, later(27))).toEqual({ sent: 0, items: 0 })
    expect(await sendSaleQueries(payload, later(29))).toEqual({ sent: 1, items: 1 })
    expect(sent[0].to).toBe('eva@example.org')
    expect(sent[0].subject).toBe('Wie ist es bei „Blau" ausgegangen?')
    expect(sent[0].text).toContain('Hallo Eva Maler,')
    expect(sent[0].text).toContain(saleLink(q.id, 'sold'))
    expect(sent[0].text).toContain(saleLink(q.id, 'unsold'))
    expect(sent[0].text).not.toMatch(/Sie |Ihr/)
    expect(await sendSaleQueries(payload, later(60))).toEqual({ sent: 0, items: 0 })
  })

  it('mehrere Anfragen: eine Mail pro Künstler*in', async () => {
    await ask(await work('Blau'))
    await ask(await work('Rot'))
    const sent = captureMail(payload)
    expect(await sendSaleQueries(payload, later(30))).toEqual({ sent: 1, items: 2 })
    expect(sent).toHaveLength(1)
    expect(sent[0].subject).toBe('Wie ist es bei 2 Anfragen ausgegangen?')
  })

  it('nicht bei Anfragen ohne Kaufabsicht, verkauften Werken, geschlossenen oder zurückgehaltenen Anfragen', async () => {
    await ask(await work('Presse'), 'presse')
    const soldW = await work('Schon verkauft')
    await ask(soldW)
    await payload.update({ collection: 'works', id: soldW, data: { availability: 'verkauft' } })
    const closed = await ask(await work('Zu'))
    await payload.update({
      collection: 'inquiries',
      id: closed.id,
      data: { status: 'abgeschlossen' },
    })
    const hold = await ask(await work('Halt'))
    await payload.update({ collection: 'inquiries', id: hold.id, data: { status: 'zur-pruefung' } })
    const sent = captureMail(payload)
    expect(await sendSaleQueries(payload, later(40))).toEqual({ sent: 0, items: 0 })
    expect(sent).toHaveLength(0)
  })

  it('ohne Adresse der Künstler*in passiert nichts und nichts wird vermerkt', async () => {
    const q = await ask(await work('Blau'))
    await payload.delete({
      collection: 'users',
      where: { role: { equals: 'kuenstler' } },
      overrideAccess: true,
    })
    expect(await sendSaleQueries(payload, later(40))).toEqual({ sent: 0, items: 0 })
    expect(
      (await payload.findByID({ collection: 'inquiries', id: q.id })).saleQuerySentAt,
    ).toBeFalsy()
  })

  it('läuft als Aufgabe der Warteschlange', async () => {
    const q = await ask(await work('Blau'))
    await payload.update({
      collection: 'inquiries',
      id: q.id,
      data: { forwardedAt: new Date(Date.now() - 30 * DAY).toISOString() },
    })
    const sent = captureMail(payload)
    await payload.jobs.queue({ task: 'verkaufsabfrage', input: {}, queue: 'tagesgeschaeft' })
    await payload.jobs.run({ queue: 'tagesgeschaeft' })
    expect(sent.filter((m) => m.subject.startsWith('Wie ist es'))).toHaveLength(1)
  })
})

describe('Knöpfe „Verkauft" und „Nicht verkauft"', () => {
  it('Links sind an Anfrage und Antwort gebunden', async () => {
    const link = saleLink(5, 'sold')
    const { i, a, t } = parts(link)
    expect(saleTokenValid(i, a, t)).toBe(true)
    expect(saleTokenValid(i, 'unsold', t)).toBe(false)
    expect(saleTokenValid('6', a, t)).toBe(false)
    expect(saleTokenValid(i, 'x', t)).toBe(false)
  })

  it('Öffnen ändert nichts; „Verkauft" setzt Anfrage und Werk, protokolliert als Künstler*in', async () => {
    const w = await work('Blau')
    const q = await ask(w)
    const { i, a, t } = parts(saleLink(q.id, 'sold'))
    const url = `http://x/api/inquiries/sale?i=${i}&a=${a}&t=${t}`
    const pg = (await getSale.handler(req(url, 'GET'))) as Response
    expect(pg.status).toBe(200)
    expect(await pg.text()).toContain('<form method="post"')
    expect((await payload.findByID({ collection: 'works', id: w })).availability).toBe('verfuegbar')

    const done = (await postSale.handler(req(url, 'POST', { i, a, t }))) as Response
    expect(done.status).toBe(200)
    expect((await payload.findByID({ collection: 'inquiries', id: q.id })).status).toBe('verkauft')
    expect((await payload.findByID({ collection: 'works', id: w })).availability).toBe('verkauft')
    const log = await payload.find({ collection: 'activity-log', sort: 'createdAt' })
    expect(log.docs.at(-1)).toMatchObject({ to: 'verkauft', actor: 'kuenstler' })
  })

  it('„Nicht verkauft" schließt die Anfrage, das Werk bleibt verfügbar', async () => {
    const w = await work('Blau')
    const q = await ask(w)
    const { i, a, t } = parts(saleLink(q.id, 'unsold'))
    await postSale.handler(req('http://x/api/inquiries/sale', 'POST', { i, a, t }))
    expect((await payload.findByID({ collection: 'inquiries', id: q.id })).status).toBe(
      'abgeschlossen',
    )
    expect((await payload.findByID({ collection: 'works', id: w })).availability).toBe('verfuegbar')
  })

  it('ein unverkäufliches Werk wird nicht verkauft; bereits Geschlossenes bleibt', async () => {
    const w = await work('Nicht feil')
    const q = await ask(w)
    await payload.update({ collection: 'works', id: w, data: { availability: 'unverkaeuflich' } })
    const s = parts(saleLink(q.id, 'sold'))
    await postSale.handler(req('http://x/api/inquiries/sale', 'POST', s))
    expect((await payload.findByID({ collection: 'works', id: w })).availability).toBe(
      'unverkaeuflich',
    )

    const spam = await ask(await work('Anderes'))
    await payload.update({ collection: 'inquiries', id: spam.id, data: { status: 'spam' } })
    const r = (await postSale.handler(
      req('http://x/api/inquiries/sale', 'POST', parts(saleLink(spam.id, 'sold'))),
    )) as Response
    expect(await r.text()).toContain('nicht mehr offen')
    expect((await payload.findByID({ collection: 'inquiries', id: spam.id })).status).toBe('spam')
  })

  it('falscher Link: 400, nichts geändert', async () => {
    const w = await work('Blau')
    const q = await ask(w)
    const bad = (await postSale.handler(
      req('http://x/api/inquiries/sale', 'POST', { i: String(q.id), a: 'sold', t: 'falsch' }),
    )) as Response
    expect(bad.status).toBe(400)
    expect((await payload.findByID({ collection: 'works', id: w })).availability).toBe('verfuegbar')
  })
})
