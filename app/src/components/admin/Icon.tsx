export default function Icon() {
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 2 }}>
      <span
        style={{
          fontWeight: 700,
          fontSize: 16,
          color: 'var(--theme-text)',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        L’
      </span>
      <span style={{ width: 14, height: 3, background: '#F58220' }} />
    </span>
  )
}
