import type { Endpoint, Payload } from 'payload'

/** So viele Werke kann eine Merkliste höchstens enthalten (Schutz vor Missbrauch). */
export const SAVED_MAX = 500

type Ops = { add?: unknown; remove?: unknown }

const ids = (v: unknown): number[] | null => {
  if (v === undefined) return []
  if (!Array.isArray(v) || v.length > SAVED_MAX) return null
  const out: number[] = []
  for (const x of v) {
    if (typeof x !== 'number' || !Number.isInteger(x) || x < 1) return null
    if (!out.includes(x)) out.push(x)
  }
  return out
}

const idOf = (v: unknown): number =>
  Number(typeof v === 'object' && v ? (v as { id: number }).id : v)

/** Liest die Merkliste des Kontos in gemerkter Reihenfolge. */
export async function readSavedWorks(payload: Payload, userId: number): Promise<number[]> {
  const u = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
    overrideAccess: true,
  })
  return ((u.savedWorks as unknown[] | undefined) ?? []).map(idOf)
}

/**
 * Wendet Änderungen an: erst hinzufügen, dann entfernen. Es werden Änderungen geschickt,
 * nie die ganze Liste, damit zwei Geräte sich nicht gegenseitig überschreiben.
 * Nummern ohne Werk werden ignoriert; verborgene Werke bleiben drin (Verbergen statt löschen).
 */
export async function applySavedOps(
  payload: Payload,
  userId: number,
  ops: Ops,
): Promise<{ ok: true; ids: number[] } | { ok: false; error: 'invalid' | 'limit' }> {
  const add = ids(ops.add)
  const remove = ids(ops.remove)
  if (!add || !remove) return { ok: false, error: 'invalid' }

  let next = await readSavedWorks(payload, userId)
  if (add.length) {
    const found = await payload.find({
      collection: 'works',
      where: { id: { in: add } },
      limit: add.length,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    const exist = new Set(found.docs.map((w) => w.id))
    for (const id of add) if (exist.has(id) && !next.includes(id)) next.push(id)
  }
  next = next.filter((id) => !remove.includes(id))
  if (next.length > SAVED_MAX) return { ok: false, error: 'limit' }

  await payload.update({
    collection: 'users',
    id: userId,
    data: { savedWorks: next },
    depth: 0,
    overrideAccess: true,
  })
  return { ok: true, ids: next }
}

/**
 * Merkliste im Konto (Konzept, 30.11.2026): angemeldete Nutzer*innen behalten sie auf jedem Gerät.
 * GET liefert die Liste, POST nimmt { add, remove } entgegen und liefert die neue Liste.
 */
export const savedEndpoints: Endpoint[] = [
  {
    path: '/saved',
    method: 'get',
    handler: async (req) => {
      const user = req.user as { id: number } | null
      if (!user) return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
      const list = await readSavedWorks(req.payload, user.id)
      return Response.json({ ok: true, ids: list }, { headers: { 'cache-control': 'no-store' } })
    },
  },
  {
    path: '/saved',
    method: 'post',
    handler: async (req) => {
      const user = req.user as { id: number } | null
      if (!user) return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
      // Nur JSON: ein Formular von einer fremden Seite kann diese Anfrage nicht auslösen.
      if (!(req.headers.get('content-type') || '').includes('application/json'))
        return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
      const body = (await req.json?.().catch(() => null)) as Ops | null
      if (!body || typeof body !== 'object')
        return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
      const r = await applySavedOps(req.payload, user.id, body)
      if (!r.ok) return Response.json(r, { status: 400 })
      return Response.json(r, { headers: { 'cache-control': 'no-store' } })
    },
  },
]
