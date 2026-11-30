import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { inquirySubmit } from '@/collections/inquirySubmit'

import { resetDb, testPayload } from './helpers'

let payload: Payload
const fixture = (f: string) => path.resolve(process.cwd(), 'tests/fixtures', f)

type Ids = {
  artistA: number
  artistB: number
  kuenstlerA: any
  kuenstlerB: any
  redaktion: any
  admin: any
  interessent: any
}
let ids: Ids

async function seed(): Promise<Ids> {
  const artistA = await payload.create({
    collection: 'artists',
    data: { name: 'Künstlerin A', _status: 'published' },
  })
  const artistB = await payload.create({
    collection: 'artists',
    data: { name: 'Künstler B', _status: 'published' },
  })
  const mk = (email: string, role: string, extra: object = {}) =>
    payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email, role, name: email, ...extra } as never,
    })
  return {
    artistA: artistA.id,
    artistB: artistB.id,
    kuenstlerA: await mk('a@example.org', 'kuenstler', { artist: artistA.id }),
    kuenstlerB: await mk('b@example.org', 'kuenstler', { artist: artistB.id }),
    redaktion: await mk('red@example.org', 'redaktion'),
    admin: await mk('admin@example.org', 'admin'),
    interessent: await mk('i@example.org', 'interessent'),
  }
}

async function image(file: string, user?: unknown) {
  return payload.create({
    collection: 'media',
    data: { alt: 'Test' },
    filePath: fixture(file),
    ...(user ? { user, overrideAccess: false } : {}),
  })
}

async function work(artist: number, extra: object = {}) {
  const img = await image('hoch-900x1600.jpg')
  return payload.create({
    collection: 'works',
    data: {
      artist,
      title: 'Ohne Titel',
      year: 2026,
      altText: 'Beschreibung',
      price: 1200,
      walls: [{ blockType: 'einzelwerk', image: img.id }],
      _status: 'published',
      ...extra,
    } as never,
  })
}

describe('Datenmodell und Rollen', () => {
  beforeAll(async () => {
    payload = await testPayload()
  })
  beforeEach(async () => {
    await resetDb(payload)
    ids = await seed()
  })

  it('Bild: Seitenverhältnis wird beim Upload gelesen, nichts beschnitten', async () => {
    const pano = await image('panorama-4000x1000.jpg')
    expect(pano.width).toBe(4000)
    expect(pano.height).toBe(1000)
    expect(pano.aspectRatio).toBe(4)
    expect(pano.meetsMinimum).toBe(true)
    // Größen behalten das Seitenverhältnis
    const s = pano.sizes as Record<
      string,
      { width?: number | null; height?: number | null; mimeType?: string | null }
    >
    expect(s.w960.width! / s.w960.height!).toBeCloseTo(4, 1)
    expect(s.w960.mimeType).toBe('image/webp')
    expect(s.w960avif.mimeType).toBe('image/avif')
    expect(s.zoom.width).toBe(3000)

    const hoch = await image('hoch-900x1600.jpg')
    expect(hoch.aspectRatio).toBeCloseTo(0.5625, 4)
    expect(hoch.meetsMinimum).toBe(false)
    // kleiner als 3000 px: keine vergrößerte Zoom-Variante
    expect((hoch.sizes as any).zoom?.width ?? null).toBeNull()
  })

  it('Werk mit Bild anlegen, mehrere Wände ohne feste Obergrenze', async () => {
    const img = await image('hoch-900x1600.jpg')
    const walls = Array.from({ length: 8 }, () => ({ blockType: 'detail', image: img.id }))
    const w = await payload.create({
      collection: 'works',
      data: {
        artist: ids.artistA,
        title: 'Installation',
        altText: 'x',
        installation: true,
        walls,
      } as never,
    })
    expect(w.walls).toHaveLength(8)
    expect(w.slug).toBe('installation')
  })

  it('Preis nur für Angemeldete; verkauft zeigt keinen Preis', async () => {
    const w = await work(ids.artistA)
    const anon = await payload.findByID({ collection: 'works', id: w.id, overrideAccess: false })
    expect(anon.price).toBeUndefined()
    const asInteressent = await payload.findByID({
      collection: 'works',
      id: w.id,
      overrideAccess: false,
      user: ids.interessent,
    })
    expect(asInteressent.price).toBe(1200)

    await payload.update({ collection: 'works', id: w.id, data: { availability: 'verkauft' } })
    const sold = await payload.findByID({
      collection: 'works',
      id: w.id,
      overrideAccess: false,
      user: ids.interessent,
    })
    expect(sold.price).toBeUndefined()
    const asOwner = await payload.findByID({
      collection: 'works',
      id: w.id,
      overrideAccess: false,
      user: ids.kuenstlerA,
    })
    expect(asOwner.price).toBe(1200)
  })

  it('Verborgene Werke sind öffentlich unsichtbar, für die Künstler*in sichtbar', async () => {
    const w = await work(ids.artistA, { hidden: true })
    const pub = await payload.find({ collection: 'works', overrideAccess: false })
    expect(pub.docs.map((d) => d.id)).not.toContain(w.id)
    const own = await payload.find({
      collection: 'works',
      overrideAccess: false,
      user: ids.kuenstlerA,
    })
    expect(own.docs.map((d) => d.id)).toContain(w.id)
  })

  it('Künstler*in bearbeitet nur eigene Werke und legt nur für sich an', async () => {
    const wB = await work(ids.artistB)
    await expect(
      payload.update({
        collection: 'works',
        id: wB.id,
        data: { title: 'fremd' },
        overrideAccess: false,
        user: ids.kuenstlerA,
      }),
    ).rejects.toThrow()

    const img = await image('hoch-900x1600.jpg')
    const created = await payload.create({
      collection: 'works',
      overrideAccess: false,
      user: ids.kuenstlerA,
      data: {
        artist: ids.artistB,
        title: 'Versuch',
        altText: 'x',
        walls: [{ blockType: 'einzelwerk', image: img.id }],
      } as never,
    })
    const artistOf = typeof created.artist === 'object' ? created.artist.id : created.artist
    expect(artistOf).toBe(ids.artistA)
  })

  it('Künstler*in kann Werke nicht löschen (verbergen statt löschen), Redaktion auch nicht, Admin schon', async () => {
    const w = await work(ids.artistA)
    await expect(
      payload.delete({
        collection: 'works',
        id: w.id,
        overrideAccess: false,
        user: ids.kuenstlerA,
      }),
    ).rejects.toThrow()
    await expect(
      payload.delete({ collection: 'works', id: w.id, overrideAccess: false, user: ids.redaktion }),
    ).rejects.toThrow()
    await payload.delete({ collection: 'works', id: w.id, overrideAccess: false, user: ids.admin })
  })

  it('Künstler*innen kommen nicht in den Payload-Admin, das Team schon', async () => {
    const access = payload.collections.users.config.access.admin!
    const check = (user: unknown) => access({ req: { user } as never })
    expect(await check(ids.kuenstlerA)).toBe(false)
    expect(await check(ids.interessent)).toBe(false)
    expect(await check(ids.redaktion)).toBe(true)
    expect(await check(ids.admin)).toBe(true)
  })

  it('Anfragen: Künstler*in sieht nur die eigenen, ohne Spam; setzt nur „beantwortet"', async () => {
    const mk = (artist: number, status = 'weitergeleitet') =>
      payload.create({
        collection: 'inquiries',
        data: { artist, message: 'Hallo', status } as never,
      })
    const own = await mk(ids.artistA)
    await mk(ids.artistA, 'spam')
    await mk(ids.artistB)
    const seen = await payload.find({
      collection: 'inquiries',
      overrideAccess: false,
      user: ids.kuenstlerA,
    })
    expect(seen.docs.map((d) => d.id)).toEqual([own.id])

    const updated = await payload.update({
      collection: 'inquiries',
      id: own.id,
      overrideAccess: false,
      user: ids.kuenstlerA,
      data: { status: 'beantwortet', message: 'geändert' },
    })
    expect(updated.status).toBe('beantwortet')
    expect(updated.message).toBe('Hallo') // Nachricht darf die Künstler*in nicht ändern
    expect(updated.answeredAt).toBeTruthy()
  })

  it('Interessent*in sieht keine Anfragen, nur das eigene Profil, und kann es löschen', async () => {
    await payload.create({
      collection: 'inquiries',
      data: { artist: ids.artistA, message: 'x' } as never,
    })
    await expect(
      payload.find({ collection: 'inquiries', overrideAccess: false, user: ids.interessent }),
    ).rejects.toThrow()
    const users = await payload.find({
      collection: 'users',
      overrideAccess: false,
      user: ids.interessent,
    })
    expect(users.docs.map((u) => u.id)).toEqual([ids.interessent.id])
    await payload.delete({
      collection: 'users',
      id: ids.interessent.id,
      overrideAccess: false,
      user: ids.interessent,
    })
  })

  it('Rolle ändern: Redaktion kann niemanden zum Team machen, Interessent*in sich selbst nicht', async () => {
    await expect(
      payload.update({
        collection: 'users',
        id: ids.kuenstlerA.id,
        data: { role: 'admin' },
        overrideAccess: false,
        user: ids.redaktion,
      }),
    ).rejects.toThrow()
    const self = await payload
      .update({
        collection: 'users',
        id: ids.interessent.id,
        data: { role: 'admin', name: 'Neu' } as never,
        overrideAccess: false,
        user: ids.interessent,
      })
      .catch(() => null)
    const after = await payload.findByID({ collection: 'users', id: ids.interessent.id })
    expect(after.role).toBe('interessent')
    expect(self === null || self.role === 'interessent').toBe(true)
  })

  it('Bewerbungen und Einstellungen sind nicht öffentlich', async () => {
    await payload.create({
      collection: 'applications',
      data: { name: 'X', email: 'x@example.org' } as never,
    })
    await expect(
      payload.find({ collection: 'applications', overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.find({ collection: 'applications', overrideAccess: false, user: ids.kuenstlerA }),
    ).rejects.toThrow()
    await expect(
      payload.findGlobal({ slug: 'settings', overrideAccess: false, user: ids.redaktion }),
    ).rejects.toThrow()
  })

  it('Raum als Folge aus Werken und Texttafeln, Entwurf bis zum Veröffentlichen', async () => {
    const w = await work(ids.artistA)
    const updated = await payload.update({
      collection: 'artists',
      id: ids.artistA,
      draft: true,
      data: {
        room: [
          { blockType: 'texttafel', kind: 'saaltext', text: 'Saaltext' },
          { blockType: 'werk', work: w.id },
        ],
      },
    })
    expect(updated.room).toHaveLength(2)
    // Öffentlich ist der Entwurf noch nicht sichtbar
    const pub = await payload.findByID({
      collection: 'artists',
      id: ids.artistA,
      overrideAccess: false,
    })
    expect(pub.room ?? []).toHaveLength(0)
    const versions = await payload.findVersions({
      collection: 'artists',
      where: { parent: { equals: ids.artistA } },
    })
    expect(versions.totalDocs).toBeGreaterThanOrEqual(2)
  })

  it('Anfrage: Interessent*in ohne Profil gibt Name und Rolle einmalig an', async () => {
    const w = await work(ids.artistA)
    const user = (await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'neu@example.org', role: 'interessent' } as never,
    })) as { id: number; email: string; role: string; name?: string; interestRole?: string }
    const send = async (body: Record<string, unknown>) =>
      (await inquirySubmit.handler({
        payload,
        user: { ...user },
        json: async () => ({
          work: w.id,
          message: 'Hallo',
          startedAt: Date.now() - 10_000,
          ...body,
        }),
      } as never)) as Response

    // ohne Name und Rolle: abgewiesen, nichts gespeichert
    expect((await send({})).status).toBe(400)
    expect((await send({ name: 'Eva', interestRole: 'quatsch' })).status).toBe(400)
    expect((await payload.count({ collection: 'inquiries' })).totalDocs).toBe(0)

    // mit Profil: Anfrage kommt an, Profil ist gespeichert
    expect((await send({ name: 'Eva Test', interestRole: 'kurator' })).status).toBe(200)
    const saved = await payload.findByID({ collection: 'users', id: user.id, overrideAccess: true })
    expect(saved.name).toBe('Eva Test')
    expect(saved.interestRole).toBe('kurator')
    expect((await payload.count({ collection: 'inquiries' })).totalDocs).toBe(1)

    // beim nächsten Mal (Konto hat jetzt ein Profil) genügt die Nachricht
    const again = (await inquirySubmit.handler({
      payload,
      user: saved,
      json: async () => ({ work: w.id, message: 'Nochmal', startedAt: Date.now() - 10_000 }),
    } as never)) as Response
    expect(again.status).toBe(200)
    expect((await payload.count({ collection: 'inquiries' })).totalDocs).toBe(2)
  })

  it('Anfrage: „Kauf" nur bei verfügbaren Werken', async () => {
    const sold = await work(ids.artistA, { availability: 'verkauft' })
    const user = { ...ids.interessent, interestRole: 'sammler', name: 'Test' }
    const send = async (type: string) =>
      (await inquirySubmit.handler({
        payload,
        user,
        json: async () => ({
          work: sold.id,
          message: 'Hallo',
          interestType: type,
          startedAt: Date.now() - 10_000,
        }),
      } as never)) as Response
    expect((await send('kauf')).status).toBe(400)
    expect((await send('leihgabe')).status).toBe(200)
  })
})
