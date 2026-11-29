'use client'

export function SignOut({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="text-button"
      onClick={async () => {
        await fetch('/api/users/logout', { method: 'POST', credentials: 'include' })
        location.reload()
      }}
    >
      {label}
    </button>
  )
}
