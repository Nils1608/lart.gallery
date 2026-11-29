import type { CollectionBeforeChangeHook } from 'payload'
import { Forbidden } from 'payload'

import { isTeam, ownArtistId } from '@/access/roles'

/**
 * Künstler*innen legen Inhalte immer für sich selbst an.
 * Das Team darf die Zuordnung frei setzen.
 */
export const forceOwnArtist =
  (artistField = 'artist'): CollectionBeforeChangeHook =>
  ({ data, req }) => {
    if (!req.user || isTeam(req.user)) return data
    const own = ownArtistId(req.user)
    if (own === undefined) throw new Forbidden(req.t)
    return { ...data, [artistField]: own }
  }
