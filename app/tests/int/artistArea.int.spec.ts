import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createOwnWork,
  reorderOwnRoom,
  restoreOwnWorkVersion,
  updateOwnWalls,
  updateOwnWork,
} from '@/collections/artistArea'
import { validateWorkInput, ALT_MAX, TITLE_MAX } from '@/lib/artistWork'
import { isArtistUser } from '@/lib/artistUser'

import { resetDb, testPayload } from './helpers'
import { MEDIA_UPLOAD_MAX_BYTES, uploadOwnMediaWall } from '@/collections/artistArea'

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

describe('Wandfolge ordnen und Verlauf (Schritt 2, zweite Scheibe)', () => {
  const reorder = (user: unknown, order: unknown) =>
    (reorderOwnRoom.handler as (req: unknown) => Promise<Response>)({
      payload,
      user,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ order }),
    })

  const setRoom = (artist: number, room: unknown[]) =>
    payload.update({
      collection: 'artists',
      id: artist,
      data: { room } as never,
      overrideAccess: true,
    })

  it('ordnet den eigenen Raum neu; die englischen Texte bleiben erhalten', async () => {
    await setRoom(evaArtist, [
      { blockType: 'texttafel', kind: 'saaltext', text: 'Eins' },
      { blockType: 'texttafel', kind: 'saaltext', text: 'Zwei' },
      { blockType: 'texttafel', kind: 'saaltext', text: 'Drei' },
    ])
    const start = await payload.findByID({
      collection: 'artists',
      id: evaArtist,
      depth: 0,
      overrideAccess: true,
    })
    const ids = (start.room as { id: string }[]).map((b) => b.id)
    // Englische Fassung des ersten Blocks
    await payload.update({
      collection: 'artists',
      id: evaArtist,
      locale: 'en',
      data: {
        room: [
          { id: ids[0], blockType: 'texttafel', kind: 'saaltext', text: 'One' },
          { id: ids[1], blockType: 'texttafel', kind: 'saaltext', text: 'Two' },
          { id: ids[2], blockType: 'texttafel', kind: 'saaltext', text: 'Three' },
        ],
      } as never,
      overrideAccess: true,
    })
    const res = await reorder(eva, [ids[2], ids[0], ids[1]])
    expect(res.status).toBe(200)
    const de = await payload.findByID({
      collection: 'artists',
      id: evaArtist,
      depth: 0,
      locale: 'de',
      overrideAccess: true,
    })
    expect((de.room as { text: string }[]).map((b) => b.text)).toEqual(['Drei', 'Eins', 'Zwei'])
    expect((de.room as { id: string }[]).map((b) => b.id)).toEqual([ids[2], ids[0], ids[1]])
    const en = await payload.findByID({
      collection: 'artists',
      id: evaArtist,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
    })
    expect((en.room as { text: string }[]).map((b) => b.text)).toEqual(['Three', 'One', 'Two'])
  })

  it('lehnt unvollständige oder fremde Reihenfolgen ab; nichts ändert sich', async () => {
    await setRoom(evaArtist, [{ blockType: 'texttafel', kind: 'saaltext', text: 'Nur einer' }])
    const before = await payload.findByID({
      collection: 'artists',
      id: evaArtist,
      depth: 0,
      overrideAccess: true,
    })
    const id = (before.room as { id: string }[])[0].id
    expect((await reorder(eva, [])).status).toBe(400)
    expect((await reorder(eva, ['unbekannt'])).status).toBe(400)
    expect((await reorder(eva, [id, id])).status).toBe(400)
    expect((await reorder(null, [id])).status).toBe(401)
    const after = await payload.findByID({
      collection: 'artists',
      id: evaArtist,
      depth: 0,
      overrideAccess: true,
    })
    expect(after.room).toEqual(before.room)
  })

  it('der Verlauf eines Werks zeigt jede Änderung', async () => {
    const img = await upload(evaArtist)
    const created = await post(eva, { title: 'V1', year: 2025, altText: 'x', media: img.id })
    const id = (await created.json()).id as number
    await (updateOwnWork.handler as (req: unknown) => Promise<Response>)({
      payload,
      user: eva,
      routeParams: { id: String(id) },
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ title: 'V2', year: 2025, altText: 'x' }),
    })
    const versions = await payload.findVersions({
      collection: 'works',
      where: { parent: { equals: id } },
      sort: '-updatedAt',
      overrideAccess: true,
      depth: 0,
    })
    expect(versions.docs.map((v) => v.version.title)).toEqual(expect.arrayContaining(['V1', 'V2']))
  })
})

describe('Preis und Status (Künstlerbereich)', () => {
  const makeWork = async () => {
    const img = await upload(evaArtist)
    const res = await post(eva, { title: 'Preis', year: 2025, altText: 'x', media: img.id })
    return (await res.json()).id as number
  }
  const save = (id: number, body: unknown, user: unknown = eva) =>
    (updateOwnWork.handler as (req: unknown) => Promise<Response>)({
      payload,
      user,
      routeParams: { id: String(id) },
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => body,
    })

  it('speichert Preis und Status; „Preis auf Anfrage" ohne Betrag', async () => {
    const id = await makeWork()
    const ok = await save(id, {
      title: 'Preis',
      year: 2025,
      altText: 'x',
      availability: 'verfuegbar',
      priceOnRequest: false,
      price: '1200',
    })
    expect(ok.status).toBe(200)
    let w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w).toMatchObject({ price: 1200, priceOnRequest: false, availability: 'verfuegbar' })

    await save(id, {
      title: 'Preis',
      year: 2025,
      altText: 'x',
      availability: 'verkauft',
      priceOnRequest: true,
      price: '999',
    })
    w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w).toMatchObject({ priceOnRequest: true, availability: 'verkauft' })
    expect(w.price ?? null).toBeNull()
  })

  it('lehnt ungültigen Preis und unbekannten Status ab; nichts ändert sich', async () => {
    const id = await makeWork()
    const base = { title: 'Preis', year: 2025, altText: 'x' }
    expect(
      (
        await save(id, {
          ...base,
          availability: 'verfuegbar',
          priceOnRequest: false,
          price: '12,5',
        })
      ).status,
    ).toBe(400)
    expect(
      (await save(id, { ...base, availability: 'verfuegbar', priceOnRequest: false, price: -3 }))
        .status,
    ).toBe(400)
    expect(
      await (
        await save(id, { ...base, availability: 'gestohlen', priceOnRequest: false, price: 10 })
      ).json(),
    ).toEqual({ ok: false, error: 'availability' })
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w.availability).toBe('verfuegbar')
  })

  it('fremdes Werk: Preis und Status bleiben unverändert (404)', async () => {
    const img = await upload(otherArtist)
    const created = await post(other, { title: 'Fremd', year: 2025, altText: 'x', media: img.id })
    const id = (await created.json()).id as number
    const res = await save(
      id,
      {
        title: 'Fremd',
        year: 2025,
        altText: 'x',
        availability: 'verkauft',
        priceOnRequest: false,
        price: '1',
      },
      eva,
    )
    expect(res.status).toBe(404)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w.availability).toBe('verfuegbar')
  })
})

describe('Englische Bildbeschreibung (Künstlerbereich)', () => {
  const save = (id: number, body: unknown, user: unknown = eva) =>
    (updateOwnWork.handler as (req: unknown) => Promise<Response>)({
      payload,
      user,
      routeParams: { id: String(id) },
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => body,
    })

  it('speichert die englische Fassung getrennt; leer lassen ändert nichts', async () => {
    const img = await upload(evaArtist)
    const created = await post(eva, {
      title: 'EN',
      year: 2025,
      altText: 'Deutsche Beschreibung',
      media: img.id,
    })
    const id = (await created.json()).id as number
    const base = { title: 'EN', year: 2025, altText: 'Deutsche Beschreibung' }
    expect((await save(id, { ...base, altTextEn: 'English description' })).status).toBe(200)
    const en = await payload.findByID({
      collection: 'works',
      id,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
    })
    const de = await payload.findByID({
      collection: 'works',
      id,
      depth: 0,
      locale: 'de',
      overrideAccess: true,
    })
    expect(en.altText).toBe('English description')
    expect(de.altText).toBe('Deutsche Beschreibung')

    expect((await save(id, { ...base, altText: 'Neue deutsche', altTextEn: '' })).status).toBe(200)
    const en2 = await payload.findByID({
      collection: 'works',
      id,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
    })
    expect(en2.altText).toBe('English description')
  })

  it('zu lange englische Beschreibung: 400', async () => {
    const img = await upload(evaArtist)
    const created = await post(eva, { title: 'EN2', year: 2025, altText: 'x', media: img.id })
    const id = (await created.json()).id as number
    const res = await save(id, {
      title: 'EN2',
      year: 2025,
      altText: 'x',
      altTextEn: 'y'.repeat(ALT_MAX + 1),
    })
    expect(await res.json()).toEqual({ ok: false, error: 'altTextEn' })
  })
})

describe('Frühere Fassung wiederherstellen', () => {
  const restore = (user: unknown, id: number, versionId: number) =>
    (restoreOwnWorkVersion.handler as (req: unknown) => Promise<Response>)({
      payload,
      user,
      routeParams: { id: String(id), versionId: String(versionId) },
      headers: new Headers(),
    })
  const update = (id: number, title: string) =>
    (updateOwnWork.handler as (req: unknown) => Promise<Response>)({
      payload,
      user: eva,
      routeParams: { id: String(id) },
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ title, year: 2025, altText: 'x' }),
    })

  it('stellt eine frühere Fassung wieder her; das Werk bleibt live und der Verlauf bleibt', async () => {
    const img = await upload(evaArtist)
    const created = await post(eva, { title: 'Erste', year: 2025, altText: 'x', media: img.id })
    const id = (await created.json()).id as number
    await update(id, 'Zweite')
    const versions = await payload.findVersions({
      collection: 'works',
      where: { parent: { equals: id } },
      sort: 'updatedAt',
      depth: 0,
      overrideAccess: true,
    })
    const first = versions.docs.find((v) => v.version.title === 'Erste')!
    const res = await restore(eva, id, Number(first.id))
    expect(res.status).toBe(200)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w).toMatchObject({ title: 'Erste', _status: 'published' })
    const after = await payload.findVersions({
      collection: 'works',
      where: { parent: { equals: id } },
      depth: 0,
      overrideAccess: true,
    })
    expect(after.totalDocs).toBeGreaterThan(versions.totalDocs)
  })

  it('eine Fassung eines fremden Werks oder fremde Künstlerin: 404, nichts ändert sich', async () => {
    const img = await upload(otherArtist)
    const created = await post(other, { title: 'Otto', year: 2025, altText: 'x', media: img.id })
    const id = (await created.json()).id as number
    const v = await payload.findVersions({
      collection: 'works',
      where: { parent: { equals: id } },
      depth: 0,
      overrideAccess: true,
    })
    expect((await restore(eva, id, Number(v.docs[0].id))).status).toBe(404)
    expect((await restore(null, id, Number(v.docs[0].id))).status).toBe(401)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect(w.title).toBe('Otto')
  })
})

describe('Wände eines Werks (Gruppe, Detail, Text)', () => {
  const saveWalls = (user: unknown, id: number, walls: unknown) =>
    (updateOwnWalls.handler as (req: unknown) => Promise<Response>)({
      payload,
      user,
      routeParams: { id: String(id) },
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ walls }),
    })
  const newWork = async () => {
    const img = await upload(evaArtist)
    const res = await post(eva, { title: 'Wände', year: 2025, altText: 'x', media: img.id })
    return { id: (await res.json()).id as number, first: img.id as number }
  }

  it('speichert Einzelwerk, Text, Gruppe und Detail in der gewählten Reihenfolge', async () => {
    const { id, first } = await newWork()
    const a = await upload(evaArtist)
    const b = await upload(evaArtist)
    const c = await upload(evaArtist)
    const res = await saveWalls(eva, id, [
      { kind: 'text', text: 'Einleitung' },
      { kind: 'gruppe', mediaIds: [Number(a.id), Number(b.id)] },
      { kind: 'detail', mediaId: Number(c.id) },
      { kind: 'einzelwerk', mediaId: first },
    ])
    expect(res.status).toBe(200)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    const walls = w.walls as {
      blockType: string
      text?: string
      images?: unknown[]
      image?: unknown
    }[]
    expect(walls.map((x) => x.blockType)).toEqual(['text', 'gruppe', 'detail', 'einzelwerk'])
    expect(walls[0].text).toBe('Einleitung')
    expect(walls[1].images).toHaveLength(2)
    expect(w._status).toBe('published')
  })

  it('fremdes Bild, Gruppe mit einem Bild und leerer Text werden abgelehnt', async () => {
    const { id } = await newWork()
    const foreign = await upload(otherArtist)
    expect(
      (await saveWalls(eva, id, [{ kind: 'detail', mediaId: Number(foreign.id) }])).status,
    ).toBe(400)
    const own = await upload(evaArtist)
    expect(
      (await saveWalls(eva, id, [{ kind: 'gruppe', mediaIds: [Number(own.id)] }])).status,
    ).toBe(400)
    expect((await saveWalls(eva, id, [{ kind: 'text', text: '   ' }])).status).toBe(400)
  })

  it('Medien-Wände: bekannte Bunny-IDs bleiben, unbekannte werden abgelehnt, fremde Werke 404', async () => {
    const { id, first } = await newWork()
    const videoId = 'a1b2c3d4-0000-4000-8000-000000000001'
    await payload.update({
      collection: 'works',
      id,
      data: {
        walls: [
          { blockType: 'medien', kind: 'video', bunnyVideoId: videoId },
          { blockType: 'einzelwerk', image: first },
        ],
      } as never,
      overrideAccess: true,
    })
    const unknown = 'ffffffff-0000-4000-8000-000000000009'
    expect(
      (await saveWalls(eva, id, [{ kind: 'medien', mediaKind: 'video', bunnyVideoId: unknown }]))
        .status,
    ).toBe(400)
    expect(
      (
        await saveWalls(eva, id, [
          { kind: 'medien', mediaKind: 'video', bunnyVideoId: videoId },
          { kind: 'text', text: 'x' },
        ])
      ).status,
    ).toBe(200)
    const w = await payload.findByID({ collection: 'works', id, depth: 0, overrideAccess: true })
    expect((w.walls as { blockType: string; bunnyVideoId?: string }[])[0]).toMatchObject({
      blockType: 'medien',
      bunnyVideoId: videoId,
    })
    const other = await newWork2()
    expect((await saveWalls(eva, other, [{ kind: 'text', text: 'x' }])).status).toBe(404)
  })

  describe('Video-Upload zu Bunny Stream', () => {
    const guid = 'a1b2c3d4-0000-4000-8000-000000000001'
    const upload = (
      user: unknown,
      id: number,
      opts: { kind?: string; type?: string; length?: string; body?: Uint8Array } = {},
    ) =>
      (uploadOwnMediaWall.handler as (req: unknown) => Promise<Response>)({
        payload,
        user,
        routeParams: { id: String(id) },
        url: `http://localhost/api/works/kuenstler/werk/${id}/medien?kind=${opts.kind ?? 'video'}`,
        headers: new Headers({
          'content-type': opts.type ?? 'video/mp4',
          'content-length': opts.length ?? '3',
          'x-video-title': encodeURIComponent('Film'),
        }),
        body: opts.body ?? new Uint8Array([1, 2, 3]),
      })
    const stubBunny = (failPut = false) => {
      const calls: string[] = []
      vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '827424')
      vi.stubEnv('BUNNY_STREAM_API_KEY', 'test-key')
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit) => {
          calls.push(`${init.method} ${url}`)
          if (init.method === 'POST') return new Response(JSON.stringify({ guid }), { status: 200 })
          if (init.method === 'PUT') return new Response(null, { status: failPut ? 500 : 200 })
          return new Response(null, { status: 200 })
        }),
      )
      return calls
    }
    const cleanup = () => {
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }

    it('legt das Video an, lädt hoch und hängt die Medien-Wand an', async () => {
      const calls = stubBunny()
      try {
        const { id } = await newWork()
        const res = await upload(eva, id)
        expect(res.status).toBe(200)
        expect(calls).toEqual([
          'POST https://video.bunnycdn.com/library/827424/videos',
          `PUT https://video.bunnycdn.com/library/827424/videos/${guid}`,
        ])
        expect((await res.json()).wall).toMatchObject({ kind: 'video', bunnyVideoId: guid })
        const w = await payload.findByID({
          collection: 'works',
          id,
          depth: 0,
          overrideAccess: true,
        })
        const walls = w.walls as { blockType: string; bunnyVideoId?: string }[]
        expect(walls.at(-1)).toMatchObject({ blockType: 'medien', bunnyVideoId: guid })
      } finally {
        cleanup()
      }
    })

    it('bei fehlgeschlagenem Upload wird das Bunny-Video wieder gelöscht', async () => {
      const calls = stubBunny(true)
      try {
        const { id } = await newWork()
        const res = await upload(eva, id)
        expect(res.status).toBe(502)
        expect(calls.at(-1)).toBe(`DELETE https://video.bunnycdn.com/library/827424/videos/${guid}`)
      } finally {
        cleanup()
      }
    })

    it('ohne Zugangsdaten: 502, kein Aufruf an Bunny', async () => {
      vi.stubEnv('BUNNY_STREAM_API_KEY', '')
      const fetchSpy = vi.fn()
      vi.stubGlobal('fetch', fetchSpy)
      try {
        const { id } = await newWork()
        expect((await upload(eva, id)).status).toBe(502)
        expect(fetchSpy).not.toHaveBeenCalled()
      } finally {
        cleanup()
      }
    })

    it('Abweisungen: falscher Dateityp 415, zu groß 413, fremdes Werk 404, nicht angemeldet 401', async () => {
      const fetchSpy = vi.fn()
      vi.stubGlobal('fetch', fetchSpy)
      try {
        const { id } = await newWork()
        expect((await upload(eva, id, { type: 'image/png' })).status).toBe(415)
        expect((await upload(eva, id, { length: String(MEDIA_UPLOAD_MAX_BYTES + 1) })).status).toBe(
          413,
        )
        const other = await newWork2()
        expect((await upload(eva, other)).status).toBe(404)
        expect((await upload(null, id)).status).toBe(401)
        expect(fetchSpy).not.toHaveBeenCalled()
      } finally {
        cleanup()
      }
    })
  })
})

async function newWork2() {
  const img = await upload(otherArtist)
  const res = await post(other, { title: 'Fremd2', year: 2025, altText: 'x', media: img.id })
  return (await res.json()).id as number
}
