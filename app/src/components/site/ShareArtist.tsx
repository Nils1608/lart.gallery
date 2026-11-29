'use client'
import { Copy, IdentificationCard, QrCode, ShareNetwork, X } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'

type Labels = {
  share: string
  copy: string
  copied: string
  qr: string
  download: string
  close: string
  qrHint: string
  card: string
  cardHint: string
  post: string
  story: string
  copyQr: string
  qrCopied: string
  shareImage: string
}

/**
 * Teilen der Künstler*innen-Seite: kurze Adresse (lart.gallery/a/<name>), QR-Code und
 * digitale Visitenkarte als Bild für Socials (Beitrag 4:5, Story 9:16).
 */
export type ShareAssets = { qrSvg: string; qrPng: string; card: (f: 'post' | 'story') => string }

export function ShareArtist({
  url,
  slug,
  name,
  labels,
  assets,
}: {
  url: string
  slug: string
  name: string
  labels: Labels
  /** Adressen von QR-Code und Karte; die Demo-Datei gibt eingebettete Bilder mit. */
  assets?: ShareAssets
}) {
  const A: ShareAssets = assets ?? {
    qrSvg: `/a/${slug}/qr.svg`,
    qrPng: `/a/${slug}/qr.png`,
    card: (f) => `/a/${slug}/card.png?format=${f}`,
  }
  const [copied, setCopied] = useState<'url' | 'qr' | null>(null)
  const [panel, setPanel] = useState<'qr' | 'card' | null>(null)
  const [fmt, setFmt] = useState<'post' | 'story'>('post')
  const display = url.replace(/^https?:\/\//, '')
  const flash = (k: 'url' | 'qr') => {
    setCopied(k)
    setTimeout(() => setCopied(null), 2000)
  }

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name} – L’ART`, url })
        return
      } catch {
        return
      }
    }
    copyUrl()
  }
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url)
      flash('url')
    } catch {}
  }
  // QR-Code als Bild in die Zwischenablage (z. B. zum Einfügen in eine Präsentation)
  const copyQr = async () => {
    try {
      const blob = fetch(A.qrPng).then((r) => r.blob())
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      flash('qr')
    } catch {
      location.href = A.qrPng
    }
  }
  // Am Handy: Bild direkt an Instagram & Co. übergeben
  const shareImage = async () => {
    const res = await fetch(A.card(fmt))
    const file = new File([await res.blob()], `lart-${slug}-${fmt}.png`, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${name} – L’ART`, text: url })
      } catch {}
    } else {
      location.href = A.card(fmt)
    }
  }

  return (
    <div className="share">
      <div className="share__row">
        <button type="button" className="plain" onClick={shareLink}>
          <ShareNetwork className="icon" aria-hidden />
          {labels.share}
        </button>
        <button type="button" className="plain" onClick={copyUrl} aria-live="polite">
          <Copy className="icon" aria-hidden />
          {copied === 'url' ? labels.copied : display}
        </button>
        <button
          type="button"
          className="plain"
          onClick={() => setPanel(panel === 'qr' ? null : 'qr')}
          aria-expanded={panel === 'qr'}
        >
          <QrCode className="icon" aria-hidden />
          {labels.qr}
        </button>
        <button
          type="button"
          className="plain"
          onClick={() => setPanel(panel === 'card' ? null : 'card')}
          aria-expanded={panel === 'card'}
        >
          <IdentificationCard className="icon" aria-hidden />
          {labels.card}
        </button>
      </div>

      {panel && (
        <div
          className={`share__panel${panel === 'card' ? ' share__panel--card' : ''}`}
          role="dialog"
          aria-label={panel === 'qr' ? labels.qr : labels.card}
        >
          <div className="share__panel-head">
            <span className="kicker" style={{ margin: 0 }}>
              {panel === 'qr' ? labels.qr : labels.card}
            </span>
            <button
              type="button"
              className="icon-button"
              onClick={() => setPanel(null)}
              aria-label={labels.close}
            >
              <X aria-hidden />
            </button>
          </div>

          {panel === 'qr' ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="share__qr"
                src={A.qrSvg}
                alt={`QR-Code: ${display}`}
                width={200}
                height={200}
              />
              <p className="small" style={{ margin: 0 }}>
                {display}
              </p>
              <p className="small muted" style={{ margin: 0 }}>
                {labels.qrHint}
              </p>
              <div className="share__row">
                <button type="button" className="plain" onClick={copyQr} aria-live="polite">
                  <Copy className="icon" aria-hidden />
                  {copied === 'qr' ? labels.qrCopied : labels.copyQr}
                </button>
                <a
                  className="link"
                  href={assets ? A.qrSvg : `${A.qrSvg}?download`}
                  download={`lart-${slug}-qr.svg`}
                >
                  <span>SVG</span>
                </a>
                <a className="link" href={A.qrPng} download={`lart-${slug}-qr.png`}>
                  <span>PNG</span>
                </a>
              </div>
            </>
          ) : (
            <>
              <div className="filters" role="tablist" style={{ margin: 0 }}>
                {(['post', 'story'] as const).map((f) => (
                  <a
                    key={f}
                    role="tab"
                    href="#"
                    aria-selected={fmt === f}
                    {...(fmt === f ? { 'aria-current': 'page' as const } : {})}
                    onClick={(e) => {
                      e.preventDefault()
                      setFmt(f)
                    }}
                  >
                    {labels[f]}
                  </a>
                ))}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={`share__card share__card--${fmt}`}
                src={A.card(fmt)}
                alt={`${labels.card}: ${name}`}
              />
              <p className="small muted" style={{ margin: 0 }}>
                {labels.cardHint}
              </p>
              <div className="share__row">
                <button type="button" className="link" onClick={shareImage}>
                  <span>{labels.shareImage}</span>
                </button>
                <a
                  className="link"
                  href={assets ? A.card(fmt) : `${A.card(fmt)}&download`}
                  download={`lart-${slug}-${fmt}.png`}
                >
                  <span>{labels.download}</span>
                </a>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
