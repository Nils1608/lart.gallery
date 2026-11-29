import QRCode from 'qrcode'

const base = () => (process.env.SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Kurze, teilbare Adresse einer Künstler*in: lart.gallery/a/<name> (entschieden 29.11.2026). */
export const shortUrl = (slug: string) => `${base()}/a/${slug}`

/** QR-Code ohne Fremddienst, auf dem eigenen Server erzeugt. Schwarz auf Weiß, damit jede Kamera ihn liest. */
export const qrSvg = (url: string) =>
  QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
  })
export const qrPng = (url: string) =>
  QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 1200 })
