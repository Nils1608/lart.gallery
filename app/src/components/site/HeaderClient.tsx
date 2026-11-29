'use client'
import { BookmarkSimple } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import type { Locale } from '@/lib/i18n'
import { readSaved, SAVED_EVENT } from '@/lib/saved'

/** Sprachwechsel: gleiche Adresse in der anderen Sprache. Keine automatische Umleitung. */
export function LangSwitch({
  locale,
  label,
  name,
}: {
  locale: Locale
  label: string
  name: string
}) {
  const path = usePathname() || `/${locale}`
  const other = locale === 'de' ? 'en' : 'de'
  const href = path.replace(/^\/(de|en)(?=\/|$)/, `/${other}`)
  return (
    <Link
      href={href}
      hrefLang={other}
      lang={other}
      aria-label={`${label} – ${name}`}
      onClick={() => {
        try {
          document.cookie = `lart-lang=${other}; path=/; max-age=31536000; samesite=lax`
        } catch {}
      }}
    >
      {label}
    </Link>
  )
}

export function SavedLink({
  locale,
  label,
  current,
}: {
  locale: Locale
  label: string
  current?: boolean
}) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const upd = () => setN(readSaved().length)
    upd()
    window.addEventListener(SAVED_EVENT, upd)
    window.addEventListener('storage', upd)
    return () => {
      window.removeEventListener(SAVED_EVENT, upd)
      window.removeEventListener('storage', upd)
    }
  }, [])
  return (
    <Link
      href={`/${locale}/saved`}
      className="saved-link"
      aria-label={`${label} (${n})`}
      {...(current ? { 'aria-current': 'page' as const } : {})}
    >
      <BookmarkSimple className="icon" weight={n ? 'fill' : 'regular'} aria-hidden />
      {n > 0 && <b>{n}</b>}
    </Link>
  )
}
