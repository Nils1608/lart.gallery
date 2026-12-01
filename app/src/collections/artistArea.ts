import type { Endpoint } from 'payload'

import { isArtist, ownArtistId } from '@/access/roles'
import {
  singleWall,
  validateAltEn,
  validateWalls,
  validateWorkInput,
  validateWorkStatus,
} from '@/lib/artistWork'

/**
 * Künstlerbereich, Schritt 1: ein neues Werk mit Bild anlegen. Nur für angemeldete Künstler*innen.
 * Das Bild kommt über die normale Medien-Schnittstelle (POST /api/media, Zuordnung erzwingt
 * forceOwnArtist); dieser Endpunkt legt das Werk an und hängt das Bild als Einzelwerk ein.
 * Sofort live (Konzept: Änderungen sind sofort sichtbar und haben einen Verlauf).
 */
export const createOwnWork: Endpoint = {
  path: '/kuenstler/werk',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    const artistId = ownArtistId(user)
    if (!user || !isArtist(user) || artistId === undefined)
      return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    if (!(req.headers.get('content-type') || '').includes('application/json'))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
    const body = (await req.json?.().catch(() => null)) as Record<string, unknown> | null
    const v = validateWorkInput(body ?? {})
    if (!v.ok) return Response.json({ ok: false, error: v.error }, { status: 400 })
    const mediaId = Number(body?.media)
    if (!Number.isInteger(mediaId) || mediaId < 1)
      return Response.json({ ok: false, error: 'media' }, { status: 400 })

    // Das Bild muss der Künstlerin gehören, sonst könnte man fremde Bilder einhängen
    const media = await req.payload
      .findByID({ collection: 'media', id: mediaId, depth: 0, overrideAccess: true })
      .catch(() => null)
    const mediaArtist = media
      ? typeof media.artist === 'object'
        ? media.artist?.id
        : media.artist
      : null
    if (!media || Number(mediaArtist) !== Number(artistId))
      return Response.json({ ok: false, error: 'media' }, { status: 400 })
    if (media.meetsMinimum === false)
      return Response.json({ ok: false, error: 'too-small' }, { status: 400 })

    const work = await req.payload.create({
      collection: 'works',
      user,
      overrideAccess: false,
      data: {
        artist: artistId,
        title: v.value.title,
        year: v.value.year,
        altText: v.value.altText,
        availability: 'verfuegbar',
        walls: singleWall(mediaId),
        _status: 'published',
      } as never,
    })
    return Response.json(
      { ok: true, id: work.id, slug: work.slug },
      { headers: { 'cache-control': 'no-store' } },
    )
  },
}

/**
 * Künstlerbereich, Schritt 2 (erste Scheibe): Titel, Jahr und Bildbeschreibung eines eigenen Werks
 * ändern. Sofort live; jede Änderung landet im Versionsverlauf (Entwürfe und Versionen sind an
 * der Sammlung Werke eingeschaltet). Fremde Werke sind für die Künstler*in nicht auffindbar: 404.
 */
export const updateOwnWork: Endpoint = {
  path: '/kuenstler/werk/:id',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    const artistId = ownArtistId(user)
    if (!user || !isArtist(user) || artistId === undefined)
      return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    if (!(req.headers.get('content-type') || '').includes('application/json'))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
    const id = Number(req.routeParams?.id)
    if (!Number.isInteger(id) || id < 1)
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
    const body = (await req.json?.().catch(() => null)) as Record<string, unknown> | null
    const v = validateWorkInput(body ?? {})
    if (!v.ok) return Response.json({ ok: false, error: v.error }, { status: 400 })
    const en = validateAltEn(body?.altTextEn)
    if (!en.ok) return Response.json({ ok: false, error: en.error }, { status: 400 })
    // Preis und Status sind optional; wenn sie fehlen, bleiben sie unverändert
    const hasStatus =
      body && ('availability' in body || 'price' in body || 'priceOnRequest' in body)
    const st = hasStatus ? validateWorkStatus(body) : null
    if (st && !st.ok) return Response.json({ ok: false, error: st.error }, { status: 400 })

    // Nur das eigene Werk: die Zugriffsregel der Sammlung entscheidet, nicht nur dieser Code
    const current = await req.payload
      .findByID({ collection: 'works', id, depth: 0, overrideAccess: false, user })
      .catch(() => null)
    if (!current || Number(current.artist) !== Number(artistId))
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })

    await req.payload.update({
      collection: 'works',
      id,
      user,
      overrideAccess: false,
      data: {
        title: v.value.title,
        year: v.value.year,
        altText: v.value.altText,
        ...(st && st.ok ? st.value : {}),
        _status: 'published',
      } as never,
    })
    if (en.value) {
      await req.payload.update({
        collection: 'works',
        id,
        locale: 'en',
        user,
        overrideAccess: false,
        data: { altText: en.value } as never,
      })
    }
    return Response.json({ ok: true, id }, { headers: { 'cache-control': 'no-store' } })
  },
}

/**
 * Künstlerbereich, Schritt 2 (zweite Scheibe): die Wandfolge des eigenen Raums ordnen.
 * Der Body nennt alle Blöcke des Raums in der neuen Reihenfolge (Block-IDs). Inhalte bleiben
 * unverändert; geprüft wird, dass es genau dieselben Blöcke sind.
 */
export const reorderOwnRoom: Endpoint = {
  path: '/kuenstler/raum/reihenfolge',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    const artistId = ownArtistId(user)
    if (!user || !isArtist(user) || artistId === undefined)
      return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    if (!(req.headers.get('content-type') || '').includes('application/json'))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
    const body = (await req.json?.().catch(() => null)) as { order?: unknown } | null
    const order = Array.isArray(body?.order) ? (body!.order as unknown[]) : null
    if (!order || !order.every((x) => typeof x === 'string'))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })

    const artist = await req.payload
      .findByID({ collection: 'artists', id: artistId, depth: 0, overrideAccess: false, user })
      .catch(() => null)
    if (!artist) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
    const room = (artist.room ?? []) as { id?: string | null }[]
    const ids = room.map((b) => b.id)
    const same =
      order.length === ids.length &&
      new Set(order).size === order.length &&
      order.every((x) => ids.includes(x as string))
    if (!same) return Response.json({ ok: false, error: 'invalid' }, { status: 400 })

    const newRoom = (order as string[]).map((id) => room.find((b) => b.id === id))
    await req.payload.update({
      collection: 'artists',
      id: artistId,
      user,
      overrideAccess: false,
      data: { room: newRoom } as never,
    })
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } })
  },
}

/**
 * Künstlerbereich: eine frühere Fassung eines eigenen Werks wiederherstellen. Die Wiederherstellung
 * legt selbst wieder eine neue Fassung an, der Verlauf bleibt also vollständig. Das Werk bleibt live.
 */
export const restoreOwnWorkVersion: Endpoint = {
  path: '/kuenstler/werk/:id/fassung/:versionId',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    const artistId = ownArtistId(user)
    if (!user || !isArtist(user) || artistId === undefined)
      return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    const id = Number(req.routeParams?.id)
    const versionId = Number(req.routeParams?.versionId)
    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(versionId) || versionId < 1)
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })

    // Das Werk muss der Künstlerin gehören, und die Fassung muss zu genau diesem Werk gehören
    const work = await req.payload
      .findByID({ collection: 'works', id, depth: 0, overrideAccess: false, user })
      .catch(() => null)
    if (!work || Number(work.artist) !== Number(artistId))
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
    const version = await req.payload
      .findVersions({
        collection: 'works',
        where: { and: [{ parent: { equals: id } }, { id: { equals: versionId } }] },
        limit: 1,
        depth: 0,
        overrideAccess: false,
        user,
      })
      .then((r) => r.docs[0] ?? null)
      .catch(() => null)
    if (!version) return Response.json({ ok: false, error: 'not-found' }, { status: 404 })

    await req.payload.restoreVersion({
      collection: 'works',
      id: String(versionId),
      user,
      overrideAccess: false,
    })
    // Eine alte Fassung kann noch als Entwurf gespeichert sein: das Werk soll live bleiben
    await req.payload.update({
      collection: 'works',
      id,
      user,
      overrideAccess: false,
      data: { _status: 'published' } as never,
    })
    return Response.json({ ok: true, id }, { headers: { 'cache-control': 'no-store' } })
  },
}

/**
 * Künstlerbereich: die Wände eines eigenen Werks ordnen, hinzufügen und entfernen
 * (Einzelwerk, Gruppe, Detail, Text). Jedes Bild muss der Künstlerin gehören (Zugriffsregel der
 * Medien-Sammlung). Medien (Video, Ton) gehören nicht hierher: Bunny Stream ist noch nicht entschieden.
 */
export const updateOwnWalls: Endpoint = {
  path: '/kuenstler/werk/:id/wande',
  method: 'post',
  handler: async (req) => {
    const user = req.user
    const artistId = ownArtistId(user)
    if (!user || !isArtist(user) || artistId === undefined)
      return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    if (!(req.headers.get('content-type') || '').includes('application/json'))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
    const id = Number(req.routeParams?.id)
    if (!Number.isInteger(id) || id < 1)
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
    const body = (await req.json?.().catch(() => null)) as { walls?: unknown } | null
    const v = validateWalls(body?.walls)
    if (!v.ok) return Response.json({ ok: false, error: v.error }, { status: 400 })

    const work = await req.payload
      .findByID({ collection: 'works', id, depth: 0, overrideAccess: false, user })
      .catch(() => null)
    if (!work || Number(work.artist) !== Number(artistId))
      return Response.json({ ok: false, error: 'not-found' }, { status: 404 })
    // Medien-Wände (Video, Ton) sind noch nicht freigegeben; sie dürfen nicht verloren gehen
    const hasMediaWall = ((work.walls ?? []) as { blockType?: string }[]).some(
      (w) => w.blockType === 'medien',
    )
    if (hasMediaWall) return Response.json({ ok: false, error: 'media-walls' }, { status: 409 })

    // Jedes Bild muss der Künstlerin gehören; sonst wird nichts gespeichert
    const mediaIds = v.value.flatMap((w) =>
      w.kind === 'gruppe' ? (w.mediaIds ?? []) : w.mediaId ? [w.mediaId] : [],
    )
    for (const mid of [...new Set(mediaIds)]) {
      // Medien sind öffentlich lesbar; geprüft wird deshalb die Zuordnung zur Künstlerin
      const media = await req.payload
        .findByID({ collection: 'media', id: mid, depth: 0, overrideAccess: true })
        .catch(() => null)
      const mediaArtist = media
        ? typeof media.artist === 'object'
          ? media.artist?.id
          : media.artist
        : null
      if (!media || Number(mediaArtist) !== Number(artistId))
        return Response.json({ ok: false, error: 'images' }, { status: 400 })
    }

    const blocks = v.value.map((w) => {
      const base = w.id ? { id: w.id } : {}
      if (w.kind === 'text') return { ...base, blockType: 'text', text: w.text }
      if (w.kind === 'gruppe') return { ...base, blockType: 'gruppe', images: w.mediaIds }
      return { ...base, blockType: w.kind, image: w.mediaId }
    })
    await req.payload.update({
      collection: 'works',
      id,
      user,
      overrideAccess: false,
      data: { walls: blocks, _status: 'published' } as never,
    })
    return Response.json({ ok: true, id }, { headers: { 'cache-control': 'no-store' } })
  },
}
