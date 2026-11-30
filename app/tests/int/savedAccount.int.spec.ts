import path from 'node:path'

import type { Payload } from 'payload'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { applySavedOps, readSavedWorks, SAVED_MAX, savedEndpoints } from '@/collections/savedWorks'
import { readSaved, toggleSaved, writeSaved } from '@/lib/saved'
import { clearSavedOnDevice, startSavedSync } from '@/lib/savedSync'

import { resetDb, testPayload } from './helpers'

let payload: Payload
let works: number[]
let me: any
let other: any

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  const a = await payload.create({
    collection: 'artists',
    data: { name: 'A', _status: 'published' },
  })
  const img = await payload.create({
    collection: 'media',
    data: { alt: 'Test' },
    filePath: path.resolve(process.cwd(), 'tests/fixtures', 'hoch-900x1600.jpg'),
  })
  works = []
  for (let i = 0; i < 4; i++) {
    const w = await payload.create({
      collection: 'works',
      data: {
        artist: a.id,
        title: `W${i}`,
        year: 2026,
        altText: 'Beschreibung',
        walls: [{ blockType: 'einzelwerk', image: img.id }],
        _status: 'published',
      } as never,
    })
    works.push(w.id)
  }
  const mk = (email: string) =>
    payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email, role: 'interessent', name: email } as never,
    })
  me = await mk('ich@example.org')
  other = await mk('andere@example.org')
})

describe('Merkliste im Konto (Server)', () => {
  it('fügt hinzu, entfernt und behält die Reihenfolge', async () => {
    const [a, b, c] = works
    expect(await applySavedOps(payload, me.id, { add: [b, a, c] })).toEqual({
      ok: true,
      ids: [b, a, c],
    })
    expect(await applySavedOps(payload, me.id, { remove: [a], add: [a, a] })).toEqual({
      ok: true,
      ids: [b, c],
    })
    expect(await readSavedWorks(payload, me.id)).toEqual([b, c])
  })

  it('zwei Geräte überschreiben sich nicht: Änderungen werden angewendet, nicht Listen', async () => {
    const [a, b, c] = works
    await applySavedOps(payload, me.id, { add: [a] }) // Gerät 1
    await applySavedOps(payload, me.id, { add: [b] }) // Gerät 2, kannte a nicht
    await applySavedOps(payload, me.id, { add: [c], remove: [a] })
    expect(await readSavedWorks(payload, me.id)).toEqual([b, c])
  })

  it('ignoriert Nummern ohne Werk und lehnt Unsinn ab', async () => {
    const [a] = works
    expect(await applySavedOps(payload, me.id, { add: [a, 99999] })).toEqual({ ok: true, ids: [a] })
    for (const bad of [
      { add: 'x' },
      { add: [1.5] },
      { add: [-1] },
      { remove: ['1'] },
      { add: [null] },
    ])
      expect(await applySavedOps(payload, me.id, bad as never)).toEqual({
        ok: false,
        error: 'invalid',
      })
    expect(
      await applySavedOps(payload, me.id, {
        add: Array.from({ length: SAVED_MAX + 1 }, (_, i) => i + 1),
      }),
    ).toEqual({
      ok: false,
      error: 'invalid',
    })
  })

  it('ein verborgenes Werk bleibt in der Liste (Verbergen statt löschen)', async () => {
    const [a] = works
    await applySavedOps(payload, me.id, { add: [a] })
    await payload.update({
      collection: 'works',
      id: a,
      data: { _status: 'draft' } as never,
      draft: true,
    } as never)
    expect(await readSavedWorks(payload, me.id)).toEqual([a])
  })

  it('Endpunkte: nur angemeldet, nur JSON, jede*r sieht nur die eigene Liste', async () => {
    const [get, post] = savedEndpoints
    const req = (user: unknown, body?: unknown, type = 'application/json') =>
      ({
        payload,
        user,
        headers: new Headers({ 'content-type': type }),
        json: async () => body,
      }) as never

    expect((await get.handler(req(null))).status).toBe(401)
    expect((await post.handler(req(null, { add: [works[0]] }))).status).toBe(401)
    expect((await post.handler(req(me, { add: [works[0]] }, 'text/plain'))).status).toBe(400)

    const ok = await post.handler(req(me, { add: [works[0], works[1]] }))
    expect(await ok.json()).toEqual({ ok: true, ids: [works[0], works[1]] })
    expect(await (await get.handler(req(other))).json()).toEqual({ ok: true, ids: [] })
    expect((await get.handler(req(me))).headers.get('cache-control')).toBe('no-store')
  })

  it('Das Team sieht die Merkliste nicht; die Person selbst schon', async () => {
    await applySavedOps(payload, me.id, { add: [works[0]] })
    const team = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 't@example.org', role: 'admin', name: 'T' } as never,
    })
    const asTeam = await payload.findByID({
      collection: 'users',
      id: me.id,
      overrideAccess: false,
      user: team,
      depth: 0,
    })
    expect(asTeam.savedWorks).toBeUndefined()
    const asMe = await payload.findByID({
      collection: 'users',
      id: me.id,
      overrideAccess: false,
      user: me,
      depth: 0,
    })
    expect((asMe.savedWorks as unknown[]).length).toBe(1)
  })

  it('wird mit dem Profil gelöscht', async () => {
    await applySavedOps(payload, me.id, { add: [works[0]] })
    await payload.delete({ collection: 'users', id: me.id, overrideAccess: false, user: me })
    const w = await payload.findByID({
      collection: 'works',
      id: works[0],
      overrideAccess: true,
      depth: 0,
    })
    expect(w.id).toBe(works[0])
  })
})

describe('Merkliste im Konto (Browser-Abgleich)', () => {
  const store = new Map<string, string>()
  let serverIds: number[]
  let calls: { add?: number[]; remove?: number[] }[]
  let online: boolean

  const fakeFetch = (async (_url: string, init: { body: string }) => {
    if (!online) throw new Error('offline')
    const b = JSON.parse(init.body)
    calls.push(b)
    serverIds = [
      ...serverIds,
      ...(b.add ?? []).filter((x: number) => !serverIds.includes(x)),
    ].filter((x) => !(b.remove ?? []).includes(x))
    return { ok: true, json: async () => ({ ok: true, ids: serverIds }) }
  }) as unknown as typeof fetch

  const settle = () => new Promise((r) => setTimeout(r, 20))

  beforeEach(() => {
    store.clear()
    serverIds = []
    calls = []
    online = true
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    })
    vi.stubGlobal('window', { dispatchEvent: () => true })
    vi.stubGlobal('Event', class {})
  })
  afterEach(() => vi.unstubAllGlobals())

  it('führt beim Anmelden Gerät und Konto zusammen', async () => {
    writeSaved([1, 2])
    serverIds = [3]
    const stop = startSavedSync(7, fakeFetch)
    await settle()
    expect(readSaved().sort()).toEqual([1, 2, 3])
    expect(serverIds.sort()).toEqual([1, 2, 3])
    stop()
  })

  it('schickt danach nur Änderungen', async () => {
    const stop = startSavedSync(7, fakeFetch)
    await settle()
    toggleSaved(5)
    toggleSaved(5)
    await settle()
    expect(calls.slice(1)).toEqual([{ add: [5] }, { remove: [5] }])
    expect(readSaved()).toEqual([])
    stop()
  })

  it('Entfernen ohne Netz kommt später nach und das Werk kehrt nicht zurück', async () => {
    serverIds = [1, 2]
    writeSaved([1, 2])
    online = false
    const stop = startSavedSync(7, fakeFetch)
    toggleSaved(1) // offline entfernt
    await settle()
    stop()
    online = true
    startSavedSync(7, fakeFetch) // nächster Besuch
    await settle()
    expect(serverIds).toEqual([2])
    expect(readSaved()).toEqual([2])
  })

  it('verwirft die Liste eines anderen Kontos auf demselben Gerät', async () => {
    writeSaved([1, 2])
    startSavedSync(7, fakeFetch)
    await settle()
    serverIds = [9] // Konto 8 hat eine eigene Liste
    startSavedSync(8, fakeFetch)
    await settle()
    expect(readSaved()).toEqual([9])
  })

  it('Abmelden nimmt die Liste vom Gerät', async () => {
    writeSaved([1])
    startSavedSync(7, fakeFetch)
    await settle()
    clearSavedOnDevice()
    expect(readSaved()).toEqual([])
    expect(store.has('lart-saved-owner')).toBe(false)
  })
})
