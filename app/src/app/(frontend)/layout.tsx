import React from 'react'

export const metadata = {
  title: "L'ART",
  robots: { index: false, follow: false },
}

/** Platzhalter. Die öffentliche Seite entsteht in Schritt 2. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body style={{ margin: 0, background: '#fff', color: '#26292D', fontFamily: 'system-ui, sans-serif' }}>{children}</body>
    </html>
  )
}
