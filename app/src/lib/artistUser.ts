import { isArtist, ownArtistId } from '@/access/roles'

/** Die Künstler*in-Nummer, wenn die Person Künstler*in ist; sonst null. */
export function isArtistUser(user: unknown): number | null {
  if (!user || !isArtist(user as never)) return null
  const id = ownArtistId(user as never)
  if (id === undefined) return null
  const n = Number(typeof id === 'object' ? (id as { id: number }).id : id)
  return Number.isInteger(n) ? n : null
}
