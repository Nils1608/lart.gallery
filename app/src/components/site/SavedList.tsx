'use client'
import { useCallback, useEffect, useState } from 'react'

import { SavedGrid } from '@/components/pages/SavedGrid'
import { type Locale, t } from '@/lib/i18n'
import { readSaved, removeSaved, SAVED_EVENT, toggleSaved } from '@/lib/saved'
import { fetchSaved, type SavedResult } from '@/lib/savedLoad'

export function SavedList({ locale, signedIn = false }: { locale: Locale; signedIn?: boolean }) {
  const d = t(locale)
  const [data, setData] = useState<SavedResult | 'error' | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await fetchSaved(readSaved(), locale))
    } catch {
      setData('error')
    }
  }, [locale])

  useEffect(() => {
    load()
    window.addEventListener(SAVED_EVENT, load)
    window.addEventListener('storage', load) // Merkliste in einem anderen Tab geändert
    return () => {
      window.removeEventListener(SAVED_EVENT, load)
      window.removeEventListener('storage', load)
    }
  }, [load])

  if (data === null) return null
  if (data === 'error')
    return (
      <p role="alert">
        {d.savedError}{' '}
        <button type="button" className="text-button" onClick={load}>
          {d.retry}
        </button>
      </p>
    )
  return (
    <>
      {!signedIn && data.items.length > 0 && <p className="muted small">{d.savedLocalHint}</p>}
      <SavedGrid
        locale={locale}
        items={data.items}
        onRemove={toggleSaved}
        gone={data.missing.length}
        onRemoveGone={() => removeSaved(data.missing)}
      />
    </>
  )
}
