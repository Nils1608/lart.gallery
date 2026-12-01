'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { validateWalls, type WallInput, type WallKind } from '@/lib/artistWork'
import type { Dict } from '@/lib/i18n'

export type WallItem = {
  key: string
  id?: string
  kind: WallKind
  mediaId?: number
  mediaIds?: number[]
  text?: string
  mediaKind?: 'video' | 'audio'
  bunnyVideoId?: string
}

let nextKey = 0
const newKey = () => `k${Date.now()}-${nextKey++}`

/**
 * Wände eines Werks: ordnen (nach oben, nach unten), hinzufügen (Text, Gruppe, Detail) und
 * entfernen. Bilder gehen über die Medien-Schnittstelle, der Server prüft jedes Bild erneut.
 * Einzelwerk bleibt bestehen; sein Bild wird hier nicht ausgetauscht.
 */
export function WallsEditor({
  d,
  workId,
  altText,
  initial,
}: {
  d: Dict['artistArea']
  workId: number
  altText: string
  initial: WallItem[]
}) {
  const [items, setItems] = useState<WallItem[]>(
    initial.map((w) => ({ ...w, key: w.key || newKey() })),
  )
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const router = useRouter()

  const move = (i: number, by: -1 | 1) => {
    const j = i + by
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems(next)
    setState('idle')
  }
  const remove = (i: number) => {
    if (items.length <= 1) return
    setItems(items.filter((_, k) => k !== i))
    setState('idle')
  }
  const add = (kind: WallKind) => {
    setItems((x) => [...x, { key: newKey(), kind, text: '', mediaIds: [] }])
    setState('idle')
  }
  const patch = (i: number, p: Partial<WallItem>) =>
    setItems((x) => x.map((w, k) => (k === i ? { ...w, ...p } : w)))

  async function upload(file: File): Promise<number | null> {
    const up = new FormData()
    up.append('file', file)
    up.append('_payload', JSON.stringify({ alt: altText || '—' }))
    const res = await fetch('/api/media', { method: 'POST', credentials: 'include', body: up })
    const json = await res.json().catch(() => null)
    if (!res.ok || !json?.doc?.id) return null
    return Number(json.doc.id)
  }

  const onPick = async (i: number, file: File | undefined, mode: 'group' | 'detail') => {
    if (!file) return
    setState('sending')
    setMessage(d.uploading)
    const id = await upload(file)
    if (!id) {
      setState('error')
      return setMessage(d.errFile)
    }
    if (mode === 'group') patch(i, { mediaIds: [...(items[i].mediaIds ?? []), id] })
    else patch(i, { mediaId: id })
    setState('idle')
    setMessage('')
  }

  const onPickMedia = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      setState('error')
      return setMessage(d.errMediaType)
    }
    const mediaKind = file.type.startsWith('audio/') ? 'audio' : 'video'
    setState('sending')
    setMessage(d.uploadingMedia)
    try {
      const res = await fetch(`/api/works/kuenstler/werk/${workId}/medien?kind=${mediaKind}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': file.type,
          'x-video-title': encodeURIComponent(file.name.slice(0, 200)),
        },
        body: file,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.wall?.bunnyVideoId) {
        setState('error')
        return setMessage(res.status === 401 ? d.errSign : d.errMedia)
      }
      // Der Server hat die Wand schon angehängt; hier wird sie nur übernommen
      setItems((x) => [
        ...x,
        {
          key: newKey(),
          id: json.wall.id ?? undefined,
          kind: 'medien',
          mediaKind,
          bunnyVideoId: json.wall.bunnyVideoId,
        },
      ])
      setState('done')
      setMessage('')
    } catch {
      setState('error')
      setMessage(d.errMedia)
    }
  }

  const save = async () => {
    const payload: WallInput[] = items.map((w) => ({
      id: w.id,
      kind: w.kind,
      mediaId: w.mediaId,
      mediaIds: w.mediaIds,
      text: w.text,
      mediaKind: w.mediaKind,
      bunnyVideoId: w.bunnyVideoId,
    }))
    const v = validateWalls(payload)
    if (!v.ok) {
      setState('error')
      return setMessage(v.error === 'text' ? d.errWallText : d.errWalls)
    }
    setState('sending')
    setMessage('')
    try {
      const res = await fetch(`/api/works/kuenstler/werk/${workId}/wande`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ walls: payload }),
      })
      if (!res.ok) {
        setState('error')
        return setMessage(res.status === 401 ? d.errSign : d.errWalls)
      }
      setState('done')
      setMessage(d.wallsSaved)
      router.refresh()
    } catch {
      setState('error')
      setMessage(d.errGeneric)
    }
  }

  const label = (w: WallItem) => {
    if (w.kind === 'einzelwerk') return d.wallSingle
    if (w.kind === 'gruppe') return `${d.wallGroup} (${w.mediaIds?.length ?? 0} ${d.imagesCount})`
    if (w.kind === 'detail') return d.wallDetail
    if (w.kind === 'medien') return w.mediaKind === 'audio' ? d.mediaAudio : d.mediaVideo
    return `${d.wallText}: ${(w.text ?? '').slice(0, 40) || '—'}`
  }

  return (
    <section className="walls-editor" aria-labelledby="walls-h">
      <h2 id="walls-h">{d.wallsTitle}</h2>
      <p className="small muted">{d.wallsHint}</p>
      <ol className="walls-editor__list">
        {items.map((w, i) => (
          <li key={w.key} className="walls-editor__item">
            <div className="walls-editor__head">
              <span>
                {i + 1}. {label(w)}
              </span>
              <span className="walls-editor__moves">
                <button
                  type="button"
                  className="link link--plain"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={`${d.orderUp}: ${label(w)}`}
                >
                  <span>↑</span>
                </button>
                <button
                  type="button"
                  className="link link--plain"
                  onClick={() => move(i, 1)}
                  disabled={i === items.length - 1}
                  aria-label={`${d.orderDown}: ${label(w)}`}
                >
                  <span>↓</span>
                </button>
                {w.kind !== 'einzelwerk' && (
                  <button
                    type="button"
                    className="link link--plain"
                    onClick={() => remove(i)}
                    disabled={items.length <= 1}
                    aria-label={`${d.remove}: ${label(w)}`}
                  >
                    <span>{d.remove}</span>
                  </button>
                )}
              </span>
            </div>
            {w.kind === 'text' && (
              <textarea
                aria-label={d.wallText}
                rows={3}
                maxLength={2000}
                value={w.text ?? ''}
                onChange={(e) => patch(i, { text: e.target.value })}
              />
            )}
            {w.kind === 'gruppe' && (
              <label className="walls-editor__file">
                <span>{d.addImage}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
                  onChange={(e) => onPick(i, e.target.files?.[0], 'group')}
                />
              </label>
            )}
            {w.kind === 'detail' && (
              <label className="walls-editor__file">
                <span>{w.mediaId ? d.replaceDetail : d.chooseDetail}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/tiff"
                  onChange={(e) => onPick(i, e.target.files?.[0], 'detail')}
                />
              </label>
            )}
          </li>
        ))}
      </ol>
      <div className="walls-editor__add">
        <button type="button" className="link link--plain" onClick={() => add('text')}>
          <span>{d.addText}</span>
        </button>
        <button type="button" className="link link--plain" onClick={() => add('gruppe')}>
          <span>{d.addGroup}</span>
        </button>
        <button type="button" className="link link--plain" onClick={() => add('detail')}>
          <span>{d.addDetail}</span>
        </button>
        <label className="walls-editor__file">
          <span>{d.addMedia}</span>
          <input
            type="file"
            accept="video/*,audio/*"
            onChange={(e) => onPickMedia(e.target.files?.[0])}
          />
        </label>
      </div>
      <button
        type="button"
        className="artist-form__submit"
        onClick={save}
        disabled={state === 'sending'}
      >
        {d.saveWalls}
      </button>
      <p className="artist-form__status" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  )
}
