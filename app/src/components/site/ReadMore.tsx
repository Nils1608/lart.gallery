'use client'
import { useState } from 'react'

export function ReadMore({
  text,
  more,
  label,
}: {
  text: string
  more?: string | null
  label: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <p>
      {text}
      {more && open && <> {more}</>}
      {more && !open && (
        <>
          {' '}
          <button
            type="button"
            className="text-button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
          >
            {label}
          </button>
        </>
      )}
    </p>
  )
}
