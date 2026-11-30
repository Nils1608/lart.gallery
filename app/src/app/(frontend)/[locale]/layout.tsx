import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { SavedSync } from '@/components/site/SavedSync'
import { currentUser } from '@/lib/data'
import { isLocale } from '@/lib/i18n'

import './base.css'
import './site.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SERVER_URL || 'http://localhost:3000'),
  title: { default: "L'ART", template: "%s – L'ART" },
  // Bis zum Start nicht indexieren (Prototyp, Platzhalter).
  robots: process.env.SITE_INDEXABLE === 'true' ? undefined : { index: false, follow: false },
  icons: { icon: '/favicon.svg' },
}

// Inhalte kommen aus dem CMS und hängen von der Anmeldung ab (Preis): immer frisch ausliefern.
export const dynamic = 'force-dynamic'

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const user = await currentUser()
  return (
    <html lang={locale}>
      <body>
        <SavedSync userId={user?.id ?? null} />
        {children}
      </body>
    </html>
  )
}
