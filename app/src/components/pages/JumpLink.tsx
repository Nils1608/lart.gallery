'use client'

/**
 * Sprung zu einem Abschnitt der Seite. Ohne JavaScript arbeitet der normale Anker;
 * mit JavaScript wird nur gescrollt, die Adresse bleibt unverändert (auch in der Demo-Datei,
 * wo die Adresse nach dem # die Seite bestimmt).
 */
export function JumpLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a
      href={`#${to}`}
      onClick={(e) => {
        e.preventDefault()
        document.getElementById(to)?.scrollIntoView()
      }}
    >
      {children}
    </a>
  )
}
