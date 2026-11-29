/** L'ART-Wortmarke im Redaktionsbereich (nur das Logo; sonst Standarddesign von Payload). */
export default function Logo() {
  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        gap: 4,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <span
        style={{
          fontWeight: 700,
          fontSize: 32,
          letterSpacing: '0.01em',
          color: 'var(--theme-text)',
        }}
      >
        L’ART
      </span>
      <span style={{ width: 46, height: 4, background: '#F58220' }} />
      <span style={{ fontSize: 13, color: 'var(--theme-elevation-500)', marginTop: 4 }}>
        Redaktion
      </span>
    </span>
  )
}
