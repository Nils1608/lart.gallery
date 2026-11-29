import type { Metadata } from 'next'

import { LOCALES, type Locale } from './i18n'

const base = () => (process.env.SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Eigene Adressen je Sprache mit gegenseitigem Verweis (hreflang). */
export function alternates(locale: Locale, path: string): Metadata['alternates'] {
  const p = path.startsWith('/') ? path : `/${path}`
  return {
    canonical: `${base()}/${locale}${p === '/' ? '' : p}`,
    languages: Object.fromEntries(LOCALES.map((l) => [l, `${base()}/${l}${p === '/' ? '' : p}`])),
  }
}

export const absUrl = (path: string) => `${base()}${path}`

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
