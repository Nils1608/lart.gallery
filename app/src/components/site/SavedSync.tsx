'use client'
import { useEffect } from 'react'

import { clearSavedOnDevice, startSavedSync } from '@/lib/savedSync'

/** Gleicht die Merkliste mit dem Konto ab, solange jemand angemeldet ist. Zeigt nichts an. */
export function SavedSync({ userId }: { userId: number | null }) {
  useEffect(() => {
    if (userId === null) return
    return startSavedSync(userId)
  }, [userId])
  return null
}

export { clearSavedOnDevice }
