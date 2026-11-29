import type { ReactNode } from 'react'

/** Über und Rechtsseiten: Titel, Einleitung, Text (von der Seite eingesetzt). */
export function ContentPage({
  title,
  description,
  children,
}: {
  title: string
  description?: string | null
  children?: ReactNode
}) {
  return (
    <main className="wrap prose">
      <h1 className="page-title">{title}</h1>
      {description && <p className="lead">{description}</p>}
      {children}
    </main>
  )
}
