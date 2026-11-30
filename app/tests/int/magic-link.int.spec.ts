import { createLocalReq, type Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { consumeLoginToken, requestLoginLink, safeRedirect } from '@/auth/magicLink'

import { captureMail, human, resetDb, testPayload, tokenFromMail } from './helpers'

let payload: Payload
let mails: ReturnType<typeof captureMail>

const req = () => createLocalReq({}, payload)

/** Cookie aus dem Anmeldelink benutzen und prüfen, wer angemeldet ist. */
async function whoAmI(cookie: string) {
  const value = cookie.split(';')[0]
  const { user } = await payload.auth({
    headers: new Headers({ cookie: value, 'sec-fetch-site': 'same-origin' }),
  })
  return user
}

describe('Login per Link', () => {
  beforeAll(async () => {
    payload = await testPayload()
  })

  beforeEach(async () => {
    await resetDb(payload)
    mails = captureMail(payload)
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'kuenstlerin@example.org', name: 'Test Künstlerin', role: 'kuenstler' },
    })
  })

  it('meldet mit gültigem Link an, Sitzung gilt 30 Tage', async () => {
    const { outcome } = await requestLoginLink(payload, {
      email: 'Kuenstlerin@Example.org',
      ...human(),
    })
    expect(outcome).toBe('sent')
    expect(mails).toHaveLength(1)
    expect(mails[0].to).toBe('kuenstlerin@example.org')

    const result = await consumeLoginToken(payload, tokenFromMail(mails[0].text), await req())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.cookie).toMatch(/payload-token=/)
    expect(result.cookie).toMatch(/HttpOnly/i)
    const maxAge = Number(result.cookie.match(/Max-Age=(\d+)/i)?.[1] ?? 0)
    const expires = result.cookie.match(/Expires=([^;]+)/i)?.[1]
    const seconds = maxAge || (expires ? (new Date(expires).getTime() - Date.now()) / 1000 : 0)
    expect(seconds).toBeGreaterThan(29 * 24 * 3600)

    const user = await whoAmI(result.cookie)
    expect(user?.email).toBe('kuenstlerin@example.org')
  })

  it('ein Link gilt nur einmal (zweiter Aufruf scheitert)', async () => {
    await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ...human() })
    const token = tokenFromMail(mails[0].text)
    expect((await consumeLoginToken(payload, token, await req())).ok).toBe(true)
    const second = await consumeLoginToken(payload, token, await req())
    expect(second).toEqual({ ok: false, reason: 'used' })
  })

  it('zwei gleichzeitige Klicks: nur einer gelingt', async () => {
    await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ...human() })
    const token = tokenFromMail(mails[0].text)
    const results = await Promise.all(
      [1, 2, 3].map(async () => consumeLoginToken(payload, token, await req())),
    )
    expect(results.filter((r) => r.ok)).toHaveLength(1)
  })

  it('abgelaufener Link (nach 15 Minuten) scheitert', async () => {
    await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ...human() })
    const token = tokenFromMail(mails[0].text)
    const later = new Date(Date.now() + 16 * 60 * 1000)
    expect(await consumeLoginToken(payload, token, await req(), later)).toEqual({
      ok: false,
      reason: 'expired',
    })
  })

  it('falscher oder erfundener Link scheitert', async () => {
    expect(await consumeLoginToken(payload, 'x'.repeat(43), await req())).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(await consumeLoginToken(payload, '', await req())).toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('falsche (unbekannte) Adresse ohne Profil: keine Mail, kein Konto', async () => {
    const { outcome } = await requestLoginLink(payload, {
      email: 'niemand@example.org',
      ...human(),
    })
    expect(outcome).toBe('unknown')
    expect(mails).toHaveLength(0)
    const { totalDocs } = await payload.count({
      collection: 'users',
      where: { email: { equals: 'niemand@example.org' } },
    })
    expect(totalDocs).toBe(0)
  })

  it('öffentliche Anmeldung nur mit E-Mail: Konto ohne Profil wird angelegt, Link geht raus', async () => {
    const { outcome } = await requestLoginLink(payload, {
      email: 'neu@example.org',
      register: true,
      ...human(),
    })
    expect(outcome).toBe('registered')
    expect(mails).toHaveLength(1)
    const { docs } = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: 'neu@example.org' } },
    })
    expect(docs[0].role).toBe('interessent')
    expect(docs[0].name).toBeFalsy()
    expect(docs[0].interestRole).toBeFalsy()
  })

  it('bekanntes Konto mit register: kein zweites Konto, Profil bleibt', async () => {
    const { outcome } = await requestLoginLink(payload, {
      email: 'kuenstlerin@example.org',
      register: true,
      ...human(),
    })
    expect(outcome).toBe('sent')
    const { totalDocs } = await payload.count({
      collection: 'users',
      where: { email: { equals: 'kuenstlerin@example.org' } },
    })
    expect(totalDocs).toBe(1)
  })

  it('ungültige Adresse wird abgewiesen', async () => {
    expect(
      (await requestLoginLink(payload, { email: 'kein-at-zeichen', ...human() })).outcome,
    ).toBe('invalid')
  })

  it('neue Interessent*in mit Pflichtprofil wird angelegt, Adresse beim Einlösen bestätigt', async () => {
    const { outcome } = await requestLoginLink(payload, {
      email: 'sammlerin@example.org',
      name: 'Sammlerin',
      interestRole: 'sammler',
      ...human(),
    })
    expect(outcome).toBe('registered')
    const u = (
      await payload.find({
        collection: 'users',
        where: { email: { equals: 'sammlerin@example.org' } },
      })
    ).docs[0]
    expect(u.role).toBe('interessent')
    expect(u.emailConfirmedAt).toBeFalsy()
    await consumeLoginToken(payload, tokenFromMail(mails[0].text), await req())
    const after = await payload.findByID({ collection: 'users', id: u.id })
    expect(after.emailConfirmedAt).toBeTruthy()
  })

  it('Selbstregistrierung legt nie eine andere Rolle an', async () => {
    await requestLoginLink(payload, {
      email: 'trick@example.org',
      name: 'Trick',
      interestRole: 'admin' as never,
      ...human(),
    })
    const { totalDocs } = await payload.count({
      collection: 'users',
      where: { email: { equals: 'trick@example.org' } },
    })
    expect(totalDocs).toBe(0)
  })

  it('Spam-Schutz: Honigtopf-Feld und zu schnelles Absenden', async () => {
    expect(
      (
        await requestLoginLink(payload, {
          email: 'kuenstlerin@example.org',
          honeypot: 'http://spam',
          ...human(),
        })
      ).outcome,
    ).toBe('spam')
    expect(
      (
        await requestLoginLink(payload, {
          email: 'kuenstlerin@example.org',
          startedAt: Date.now() - 500,
        })
      ).outcome,
    ).toBe('spam')
    expect((await requestLoginLink(payload, { email: 'kuenstlerin@example.org' })).outcome).toBe(
      'spam',
    )
    expect(mails).toHaveLength(0)
  })

  it('Limit pro Adresse: der sechste Link in einer Stunde wird abgewiesen', async () => {
    for (let i = 0; i < 5; i++) {
      expect(
        (await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ...human() })).outcome,
      ).toBe('sent')
    }
    expect(
      (await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ...human() })).outcome,
    ).toBe('rate-limited')
    expect(mails).toHaveLength(5)
  })

  it('Limit pro Netzwerk', async () => {
    await payload.updateGlobal({
      slug: 'settings',
      data: { limits: { linksPerNetworkPerHour: 2 } },
    })
    const ip = '203.0.113.7'
    expect(
      (await requestLoginLink(payload, { email: 'a@example.org', ip, ...human() })).outcome,
    ).toBe('unknown')
    expect(
      (await requestLoginLink(payload, { email: 'b@example.org', ip, ...human() })).outcome,
    ).toBe('unknown')
    expect(
      (await requestLoginLink(payload, { email: 'kuenstlerin@example.org', ip, ...human() }))
        .outcome,
    ).toBe('rate-limited')
  })

  it('Anmeldung mit Passwort ist gesperrt', async () => {
    await expect(
      payload.login({
        collection: 'users',
        data: { email: 'kuenstlerin@example.org', password: 'irgendwas' },
      }),
    ).rejects.toThrow()
    await expect(
      payload.forgotPassword({ collection: 'users', data: { email: 'kuenstlerin@example.org' } }),
    ).rejects.toThrow()
  })

  it('Weiterleitung nur auf eigene Seiten', () => {
    expect(safeRedirect('/de/artists/x/works/')).toBe('/de/artists/x/works/')
    expect(safeRedirect('https://boese.example')).toBe('/')
    expect(safeRedirect('//boese.example')).toBe('/')
    expect(safeRedirect('/\\boese.example')).toBe('/')
  })

  it('der Link führt zurück zum Werk (Weiterleitung aus dem Blatt)', async () => {
    await requestLoginLink(payload, {
      email: 'kuenstlerin@example.org',
      redirect: '/en/artists/a/works/w-2026/?sheet=1',
      ...human(),
    })
    const r = await consumeLoginToken(payload, tokenFromMail(mails[0].text), await req())
    expect(r.ok && r.redirect).toBe('/en/artists/a/works/w-2026/?sheet=1')
  })
})
