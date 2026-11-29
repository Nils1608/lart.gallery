'use client'
import { Copy, QrCode, ShareNetwork, X } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'

type Labels = {
  share: string
  copy: string
  copied: string
  qr: string
  download: string
  close: string
  qrHint: string
}

/** Teilen der Künstler*innen-Seite: kurze Adresse und QR-Code (lart.gallery/a/<name>). */
export function ShareArtist({
  url,
  slug,
  name,
  labels,
}: {
  url: string
  slug: string
  name: string
  labels: Labels
}) {
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState(false)
  const display = url.replace(/^https?:\/\//, '')

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name} – L’ART`, url })
        return
      } catch {
        /* abgebrochen */
      }
    }
    copy()
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="share">
      <div className="share__row">
        <button type="button" className="plain" onClick={share}>
          <ShareNetwork className="icon" aria-hidden />
          {labels.share}
        </button>
        <button type="button" className="plain" onClick={copy} aria-live="polite">
          <Copy className="icon" aria-hidden />
          {copied ? labels.copied : display}
        </button>
        <button type="button" className="plain" onClick={() => setQr(true)} aria-expanded={qr}>
          <QrCode className="icon" aria-hidden />
          {labels.qr}
        </button>
      </div>
      {qr && (
        <div className="share__qr" role="dialog" aria-label={labels.qr}>
          <div className="share__qr-head">
            <span className="kicker" style={{ margin: 0 }}>
              {name}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setQr(false)}
              aria-label={labels.close}
            >
              <X aria-hidden />
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/a/${slug}/qr.svg`} alt={`QR-Code: ${display}`} width={220} height={220} />
          <p className="small" style={{ margin: 0 }}>
            {display}
          </p>
          <p className="small muted" style={{ margin: 0 }}>
            {labels.qrHint}
          </p>
          <div className="share__row">
            <a className="link" href={`/a/${slug}/qr.svg?download`}>
              <span>{labels.download} SVG</span>
            </a>
            <a className="link" href={`/a/${slug}/qr.png`}>
              <span>{labels.download} PNG</span>
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
