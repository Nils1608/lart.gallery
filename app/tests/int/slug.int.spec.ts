import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { resetDb, testPayload } from './helpers'

let payload: Payload
let admin: any
let redaktion: any

describe('Kurzname (lart.gallery/a/name) bleibt stabil', () => {
  beforeAll(async () => {
    payload = await testPayload()
  })
  beforeEach(async () => {
    await resetDb(payload)
    admin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'a@example.org', role: 'admin' } as never,
    })
    redaktion = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email: 'r@example.org', role: 'redaktion' } as never,
    })
  })

  it('vor der ersten Veröffentlichung frei änderbar', async () => {
    const a = await payload.create({
      collection: 'artists',
      data: { name: 'Erste Probe', _status: 'draft' },
    })
    expect(a.slug).toBe('erste-probe')
    const u = await payload.update({
      collection: 'artists',
      id: a.id,
      data: { slug: 'probe' },
      overrideAccess: false,
      user: redaktion,
      draft: true,
    })
    expect(u.slug).toBe('probe')
    expect(u.slugLocked).toBeFalsy()
  })

  it('nach Veröffentlichung gesperrt; Redaktion kann nicht ändern, Name ändert den Kurznamen nicht', async () => {
    const a = await payload.create({
      collection: 'artists',
      data: { name: 'Zweite Probe', _status: 'published' },
    })
    expect(a.slugLocked).toBe(true)
    // Feld ist für die Redaktion gesperrt: die Änderung wird verworfen
    const tried = await payload
      .update({
        collection: 'artists',
        id: a.id,
        data: { slug: 'neu' },
        overrideAccess: false,
        user: redaktion,
      })
      .catch(() => null)
    expect(tried === null || tried.slug === 'zweite-probe').toBe(true)
    expect((await payload.findByID({ collection: 'artists', id: a.id })).slug).toBe('zweite-probe')
    const renamed = await payload.update({
      collection: 'artists',
      id: a.id,
      data: { name: 'Anderer Name' },
    })
    expect(renamed.slug).toBe('zweite-probe')
  })

  it('Sperre lässt sich nicht über die Eingabe aufheben', async () => {
    const a = await payload.create({
      collection: 'artists',
      data: { name: 'Dritte Probe', _status: 'published' },
    })
    const u = await payload.update({
      collection: 'artists',
      id: a.id,
      data: { slugLocked: false, formerSlugs: [{ slug: 'fremd' }] } as never,
    })
    expect(u.slugLocked).toBe(true)
    expect(u.formerSlugs ?? []).toHaveLength(0)
  })

  it('Admin darf ändern, der alte Name wird gemerkt und leitet weiter', async () => {
    const a = await payload.create({
      collection: 'artists',
      data: { name: 'Vierte Probe', _status: 'published' },
    })
    const u = await payload.update({
      collection: 'artists',
      id: a.id,
      data: { slug: 'vierte' },
      overrideAccess: false,
      user: admin,
    })
    expect(u.slug).toBe('vierte')
    expect(u.formerSlugs?.map((f) => f.slug)).toEqual(['vierte-probe'])
    const found = await payload.find({
      collection: 'artists',
      where: { 'formerSlugs.slug': { equals: 'vierte-probe' } },
    })
    expect(found.docs[0]?.id).toBe(a.id)
  })
})
