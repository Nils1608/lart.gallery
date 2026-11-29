import { useEffect, useState } from 'react'

export const hashPath = () => (location.hash.replace(/^#/, '') || '/de').split('?')[0]
export const hashQuery = () => new URLSearchParams(location.hash.split('?')[1] ?? '')

/** Ersatz für usePathname in der Demo-Datei. */
export function usePathname() {
  const [p, setP] = useState(hashPath())
  useEffect(() => {
    const on = () => setP(hashPath())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return p
}
export const notFound = () => {
  throw new Error('not found')
}
