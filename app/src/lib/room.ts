import 'server-only'

import type { RoomData } from '@/components/room/types'
import type { Artist } from '@/payload-types'

import { currentUser, roomSettings } from './data'
import type { Locale } from './i18n'
import { roomCore } from './roomCore'

/** Raum für die Besucher*in: mit Anmeldestatus und Einstellung zur Mindestgröße. */
export async function buildRoom(
  locale: Locale,
  a: Artist,
  startWorkSlug?: string,
): Promise<RoomData | null> {
  const user = await currentUser()
  const { minWallScale } = await roomSettings()
  return roomCore(locale, a, {
    startWorkSlug,
    minWallScale,
    signedIn: user
      ? {
          name: user.name || user.email,
          role: user.interestRole ?? user.role,
          needsProfile: user.role === 'interessent' && (!user.name || !user.interestRole),
        }
      : null,
  })
}
