'use client'
import { useFormFields } from '@payloadcms/ui'

/** Im Redaktionsbereich: kurze Adresse und QR-Code der Künstler*in (Standardmittel: UI-Feld). */
export default function ShareField() {
  const slug = useFormFields(([fields]) => fields.slug?.value as string | undefined)
  if (!slug) return null
  const base = typeof window !== 'undefined' ? window.location.origin : ''
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ fontSize: 13, marginBottom: 6 }}>Teilbare Adresse und QR-Code</div>
      <a href={`/a/${slug}`} target="_blank" rel="noreferrer">
        {base.replace(/^https?:\/\//, '')}/a/{slug}
      </a>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 8 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/a/${slug}/qr.svg`} alt="QR-Code" width={96} height={96} />
        <a href={`/a/${slug}/qr.svg?download`}>SVG</a>
        <a href={`/a/${slug}/qr.png`}>PNG</a>
      </div>
    </div>
  )
}
