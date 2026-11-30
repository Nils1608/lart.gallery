import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { createOwnWork, updateOwnWork } from '@/collections/artistArea'
import { validateWorkInput, ALT_MAX, TITLE_MAX } from '@/lib/artistWork'
import { isArtistUser } from '@/lib/artistUser'

import { resetDb, testPayload } from './helpers'

let payload: Payload
let eva: any
let other: any
let evaArtist: number
let otherArtist: number
const handler = createOwnWork.handler as (req: unknown) => Promise<Response>

beforeAll(async () => {
  payload = await testPayload()
})

beforeEach(async () => {
  await resetDb(payload)
  evaArtist = (
    await payload.create({ collection: 'artists', data: { name: 'Eva', _status: 'published' } })
  ).id
  otherArtist = (
    await payload.create({ collection: 'artists', data: { name: 'Otto', _status: 'published' } })
  ).id
  eva = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: 'eva@example.org', role: 'kuenstler', name: 'Eva', artist: evaArtist } as never,
  })
  other = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: {
      email: 'otto@example.org',
      role: 'kuenstler',
      name: 'Otto',
      artist: otherArtist,
    } as never,
  })
})

const upload = (artist: number, alt = 'Ein blaues Bild', file = 'panorama-4000x1000.jpg') =>
  payload.create({
    collection: 'media',
    user: artist === evaArtist ? eva : other,
    overrideAccess: false,
    data: { alt, artist } as never,
    filePath: path.resolve(process.cwd(), 'tests/fixtures', file),
  })

const post = (user: unknown, body: unknown) =>
  handler({
    payload,
    user,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  })

describe('Eingaben für ein Werk', () => {
  it('prüft Titel, Jahr und Bildbeschreibung', () => {
    const ok = { title: ' Blau ', year: '2026', altText: 'Blaue Fläche' }
    expect(validateWorkInput(ok)).toEqual({
      ok: true,
      value: { title: 'Blau', year: 2026, altText: 'Blaue Fläche' },
    })
    expect(validateWorkInput({ ...ok, title: '  ' })).toEqual({ ok: false, error: 'title' })
    expect(validateWorkInput({ ...ok, title: 'x'.repeat(TITLE_MAX + 1) })).toEqual({
      ok: false,
      error: 'title',
    })
    expect(validateWorkInput({ ...ok, year: 1899 })).toEqual({ ok: false, error: 'year' })
    expect(validateWorkInput({ ...ok, year: 2.5 })).toEqual({ ok: false, error: 'year' })
    expect(validateWorkInput({ ...ok, year: 'abc' })).toEqual({ ok: false, error: 'year' })
    expect(validateWorkInput({ ...ok, altText: '' })).toEqual({ ok: false, error: 'altText' })
    expect(validateWorkInput({ ...ok, altText: 'x'.repeat(ALT_MAX + 1) })).toEqual({
      ok: false,
      error: 'altText',
    })
  })

  it('erkennt Künstler*innen; andere Rollen nicht', () => {
    expect(isArtistUser(eva)).toBe(evaArtist)
    expect(isArtistUser(null)).toBeNull()
    expect(isArtistUser({ role: 'interessent' })).toBeNull()
    expect(isArtistUser({ role: 'kuenstler' })).toBeNull() // ohne Zuordnung
  })
})

describe('Werk anlegen (Künstlerbereich)', () => {
  it('legt ein sofort sichtbares Werk mit dem Bild als Einzelwerk an', async () => {
    const img = await upload(evaArtist)
    const res = await post(eva, {
      title: 'Blau',
      year: 2026,
      altText: 'Blaue Fläche',
      media: img.id,
    })
    expect(res.status).toBe(200)
    const { id } = await res.json()
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w).toMatchObject({
      title: 'Blau',
      year: 2026,
      artist: evaArtist,
      _status: 'published',
      availability: 'verfuegbar',
    })
    expect(w.walls[0]).toMatchObject({ blockType: 'einzelwerk' })
  })

  it('ohne Anmeldung oder als Nicht-Künstler*in: 401', async () => {
    const img = await upload(evaArtist)
    const body = { title: 'Blau', year: 2026, altText: 'x', media: img.id }
    expect((await post(null, body)).status).toBe(401)
    const interessent = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'sam@example.org', role: 'interessent' } as never,
    })
    expect((await post(interessent, body)).status).toBe(401)
  })

  it('ein fremdes Bild wird nicht eingehängt', async () => {
    const fremd = await upload(otherArtist)
    const res = await post(eva, { title: 'Blau', year: 2026, altText: 'x', media: fremd.id })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ ok: false, error: 'media' })
  })

  it('ein zu kleines Bild wird abgelehnt (lange Seite unter 3000 Pixel)', async () => {
    const img = await upload(evaArtist, 'klein', 'hoch-900x1600.jpg')
    await payload.update({
      collection: 'media',
      id: img.id,
      data: { meetsMinimum: false } as never,
      overrideAccess: true,
    })
    const res = await post(eva, { title: 'Blau', year: 2026, altText: 'x', media: img.id })
    expect(await res.json()).toEqual({ ok: false, error: 'too-small' })
  })

  it('fehlende Bildbeschreibung wird abgelehnt und nichts angelegt', async () => {
    const img = await upload(evaArtist)
    const res = await post(eva, { title: 'Blau', year: 2026, altText: '', media: img.id })
    expect(res.status).toBe(400)
    expect((await payload.count({ collection: 'works' })).totalDocs).toBe(0)
  })

  it('die Künstler*in sieht nur die eigenen Werke, auch Entwürfe', async () => {
    const img = await upload(evaArtist)
    await post(eva, { title: 'Eigenes', year: 2026, altText: 'x', media: img.id })
    const img2 = await upload(otherArtist)
    await post(other, { title: 'Fremdes', year: 2026, altText: 'x', media: img2.id })
    await payload.create({
      collection: 'works',
      overrideAccess: true,
      data: {
        artist: evaArtist,
        title: 'Entwurf',
        year: 2025,
        altText: 'x',
        walls: [{ blockType: 'einzelwerk', image: img.id }],
        _status: 'draft',
      } as never,
    })
    const mine = await payload.find({
      collection: 'works',
      where: { artist: { equals: evaArtist } },
      overrideAccess: false,
      user: eva,
      depth: 0,
      draft: true,
    })
    expect(mine.docs.map((w) => w.title).sort()).toEqual(['Eigenes', 'Entwurf'])
  })
})

const patch = (user: unknown, id: number, body: unknown) =>
  (updateOwnWork.handler as (req: unknown) => Promise<Response>)({
    payload,
    user,
    routeParams: { id: String(id) },
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  })

describe('Werk bearbeiten (Künstlerbereich, Schritt 2)', () => {
  const makeWork = async (artist: number, user: unknown) => {
    const img = await upload(artist)
    const res = await post(user, { title: 'Alt', year: 2025, altText: 'Alt', media: img.id })
    return (await res.json()).id as number
  }

  it('ändert Titel, Jahr und Bildbeschreibung des eigenen Werks sofort', async () => {
    const id = await makeWork(evaArtist, eva)
    const res = await patch(eva, id, { title: 'Neu', year: 2026, altText: 'Neue Beschreibung' })
    expect(res.status).toBe(200)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w).toMatchObject({
      title: 'Neu',
      year: 2026,
      altText: 'Neue Beschreibung',
      _status: 'published',
    })
    expect(w.artist).toBe(evaArtist)
  })

  it('fremde Werke ändert die Künstlerin nicht; die Antwort ist 404', async () => {
    const id = await makeWork(otherArtist, other)
    const res = await patch(eva, id, { title: 'Gestohlen', year: 2026, altText: 'x' })
    expect(res.status).toBe(404)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w.title).toBe('Alt')
  })

  it('ohne Anmeldung: 401; ungültige Eingaben: 400 ohne Änderung', async () => {
    const id = await makeWork(evaArtist, eva)
    expect((await patch(null, id, { title: 'x', year: 2026, altText: 'x' })).status).toBe(401)
    const res = await patch(eva, id, { title: 'x', year: 2026, altText: '' })
    expect(res.status).toBe(400)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w.title).toBe('Alt')
  })

  it('jede Änderung landet im Versionsverlauf', async () => {
    const id = await makeWork(evaArtist, eva)
    await patch(eva, id, { title: 'Zwei', year: 2026, altText: 'x' })
    const versions = await payload.findVersions({
      collection: 'works',
      where: { parent: { equals: id } },
      overrideAccess: true,
    })
    expect(versions.totalDocs).toBeGreaterThanOrEqual(2)
  })
})
