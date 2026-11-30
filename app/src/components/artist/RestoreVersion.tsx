'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { Dict } from '@/lib/i18n'

/** Eine frühere Fassung wiederherstellen. Legt eine neue Fassung an; der Verlauf bleibt. */
export function RestoreVersion({
  d,
  workId,
  versionId,
}: {
  d: Dict['artistArea']
  workId: number
  versionId: number | string
}) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const router = useRouter()

  const restore = async () => {
    setState('sending')
    try {
      const res = await fetch(`/api/works/kuenstler/werk/${workId}/fassung/${versionId}`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) return setState('error')
      setState('done')
      router.refresh()
    } catch {
      setState('error')
    }
  }

  return (
    <span className="artist-restore">
      <button
        type="button"
        className="link link--plain"
        onClick={restore}
        disabled={state === 'sending'}
      >
        <span>{d.restoreVersion}</span>
      </button>
      {state === 'done' && <span role="status"> {d.restoreDone}</span>}
      {state === 'error' && <span role="status"> {d.errGeneric}</span>}
    </span>
  )
}
