import type { Payload, PayloadRequest } from 'payload'
import { solveChallenge } from 'altcha-lib/v1'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { newAltchaChallenge, verifyAltcha } from '@/auth/altcha'
import { magicLinkEndpoints } from '@/auth/endpoints'
import { solve } from '@/lib/altchaClient'

import { captureMail, human, resetDb, testPayload } from './helpers'

let payload: Payload
let mails: ReturnType<typeof captureMail>

/** Löst eine Aufgabe so, wie es der Browser tut. */
async function solved(now?: Date) {
  const c = await newAltchaChallenge(payload, now)
  const s = await solveChallenge(c.challenge, c.salt, c.algorithm, c.maxnumber).promise
  if (!s) throw new Error('nicht lösbar')
  return btoa(
    JSON.stringify({
      algorithm: c.algorithm,
      challenge: c.challenge,
      number: s.number,
      salt: c.salt,
      signature: c.signature,
    }),
  )
}

const handler = (path: string, method: 'get' | 'post') =>
  magicLinkEndpoints.find((e) => e.path === path && e.method === method)!.handler

const post = (body: Record<string, unknown>) =>
  handler(
    '/magic-link/request',
    'post',
  )({
    payload,
    headers: new Headers({ 'content-type': 'application/json' }),
    url: 'http://localhost/api/users/magic-link/request',
    json: async () => body,
  } as unknown as PayloadRequest)

describe('ALTCHA vor dem Link-Versand', () => {
  beforeAll(async () => {
    payload = await testPayload()
  })
  beforeEach(async () => {
    await resetDb(payload)
    mails = captureMail(payload)
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'a@example.org', name: 'Test', role: 'kuenstler' },
    })
  })

  it('gibt eine signierte Aufgabe aus', async () => {
    const res = (await handler(
      '/magic-link/challenge',
      'get',
    )({
      payload,
      headers: new Headers(),
    } as unknown as PayloadRequest)) as Response
    const c = await res.json()
    expect(c.salt).toBeTruthy()
    expect(c.signature).toBeTruthy()
    expect(c.maxnumber).toBe(100_000)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('akzeptiert eine richtig gelöste Aufgabe', async () => {
    expect(await verifyAltcha(payload, await solved())).not.toBeNull()
  })

  it('die Lösung des Browsers (altchaClient) wird vom Server akzeptiert', async () => {
    const c = await newAltchaChallenge(payload)
    const token = await solve(c)
    expect(token).toBeTruthy()
    expect(await verifyAltcha(payload, token)).not.toBeNull()
  })

  it('lehnt fehlende, falsche und veränderte Lösungen ab', async () => {
    expect(await verifyAltcha(payload, undefined)).toBeNull()
    expect(await verifyAltcha(payload, 'quatsch')).toBeNull()
    const ok = JSON.parse(atob(await solved()))
    const wrong = btoa(JSON.stringify({ ...ok, number: ok.number + 1 }))
    expect(await verifyAltcha(payload, wrong)).toBeNull()
    const forged = btoa(JSON.stringify({ ...ok, signature: '0'.repeat(64) }))
    expect(await verifyAltcha(payload, forged)).toBeNull()
  })

  it('lehnt abgelaufene Aufgaben ab', async () => {
    const old = new Date(Date.now() - 30 * 60_000)
    expect(await verifyAltcha(payload, await solved(old))).toBeNull()
  })

  it('verschickt ohne Lösung keinen Link', async () => {
    const res = (await post({ email: 'a@example.org', ...human() })) as Response
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('captcha')
    expect(mails).toHaveLength(0)
  })

  it('verschickt mit Lösung den Link, jede Lösung gilt aber nur einmal', async () => {
    const token = await solved()
    const first = (await post({ email: 'a@example.org', altcha: token, ...human() })) as Response
    expect(first.status).toBe(200)
    expect(mails).toHaveLength(1)
    const again = (await post({ email: 'a@example.org', altcha: token, ...human() })) as Response
    expect(again.status).toBe(400)
    expect((await again.json()).error).toBe('captcha')
    expect(mails).toHaveLength(1)
  })

  it('Antwort ist für bekannte und unbekannte Adressen gleich (verrät kein Konto)', async () => {
    const known = (await post({
      email: 'a@example.org',
      register: true,
      altcha: await solved(),
      ...human(),
    })) as Response
    const unknown = (await post({
      email: 'ganz-neu@example.org',
      register: true,
      altcha: await solved(),
      ...human(),
    })) as Response
    expect(known.status).toBe(200)
    expect(unknown.status).toBe(200)
    expect(await known.json()).toEqual(await unknown.json())
  })
})
