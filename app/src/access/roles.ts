import type { Access, FieldAccess, PayloadRequest, Where } from 'payload'

/**
 * Rollen laut Konzept „Rollen und Rechte".
 * Beirat kommt erst, wenn er steht (siehe Konzept), deshalb noch nicht angelegt.
 */
export const ROLES = ['admin', 'redaktion', 'kuenstler', 'interessent'] as const
export type Role = (typeof ROLES)[number]

type AnyUser = PayloadRequest['user']

const roleOf = (user: AnyUser): Role | undefined =>
  user && 'role' in user ? ((user as { role?: Role }).role ?? undefined) : undefined

export const isAdmin = (user: AnyUser) => roleOf(user) === 'admin'
export const isTeam = (user: AnyUser) => {
  const r = roleOf(user)
  return r === 'admin' || r === 'redaktion'
}
export const isArtist = (user: AnyUser) => roleOf(user) === 'kuenstler'

/** ID des Künstler*innen-Profils, das zu einem Künstler*innen-Konto gehört. */
export const ownArtistId = (user: AnyUser): number | string | undefined => {
  if (!isArtist(user)) return undefined
  const a = (user as { artist?: unknown }).artist
  if (!a) return undefined
  return typeof a === 'object' ? (a as { id: number | string }).id : (a as number | string)
}

// ---------- fertige Regeln ----------

export const adminOnly: Access = ({ req }) => isAdmin(req.user)
export const teamOnly: Access = ({ req }) => isTeam(req.user)
export const anyone: Access = () => true

export const adminOnlyField: FieldAccess = ({ req }) => isAdmin(req.user)
export const teamOnlyField: FieldAccess = ({ req }) => isTeam(req.user)

/**
 * Inhalte einer Künstler*in (Werke, Reihen, Termine): Team alles,
 * Künstler*in nur die eigenen, Öffentlichkeit nur Veröffentlichtes.
 * `artistField` ist das Beziehungsfeld zur Künstler*in.
 */
export const ownedByArtist =
  (artistField: string, opts: { publicWhere?: Where } = {}): Access =>
  ({ req }) => {
    if (isTeam(req.user)) return true
    const own = ownArtistId(req.user)
    const publicWhere = opts.publicWhere
    if (own !== undefined) {
      const mine: Where = { [artistField]: { equals: own } }
      return publicWhere ? { or: [mine, publicWhere] } : mine
    }
    return publicWhere ?? false
  }

/** Schreiben nur Team oder die eigene Künstler*in. */
export const ownedByArtistWrite =
  (artistField: string): Access =>
  ({ req }) => {
    if (isTeam(req.user)) return true
    const own = ownArtistId(req.user)
    return own !== undefined ? { [artistField]: { equals: own } } : false
  }

/** Anlegen: Team oder Künstler*in (die Zuordnung erzwingt `forceOwnArtist`). */
export const teamOrArtist: Access = ({ req }) => isTeam(req.user) || isArtist(req.user)
