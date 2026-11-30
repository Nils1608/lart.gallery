'use client'

import { clearSavedOnDevice } from '@/lib/savedSync'

export function SignOut({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="text-button"
      onClick={async () => {
        await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
        clearSavedOnDevice() // die Liste liegt im Konto; auf einem fremden Gerät bleibt nichts zurück
        location.reload()
      }}
    >
      {label}
    </button>
  )
}
