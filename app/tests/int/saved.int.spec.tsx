import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SavedGrid } from '@/components/pages/SavedGrid'
import { fetchSaved } from '@/lib/savedLoad'

const doc = (id: number, extra: object = {}) => ({
  id,
  title: `Werk ${id}`,
  year: 2026,
  slug: `w${id}`,
  artist: { name: 'Eva', slug: 'eva' },
  altText: 'Beschreibung',
  availability: 'verfuegbar',
  walls: [{ image: { url: `/m${id}.jpg`, sizes: { w480: { url: `/m${id}-480.jpg` } } } }],
  ...extra,
})

const fake = (status: number, body: unknown) =>
  (async () => ({ ok: status < 400, status, json: async () => body })) as unknown as typeof fetch

describe('Merkliste', () => {
  it('lädt gemerkte Werke in der gemerkten Reihenfolge', async () => {
    const r = await fetchSaved([3, 1], 'de', fake(200, { docs: [doc(1), doc(3)] }))
    expect(r.items.map((i) => i.id)).toEqual([3, 1])
    expect(r.items[0].thumb).toBe('/m3-480.jpg')
    expect(r.missing).toEqual([])
  })

  it('meldet nicht sichtbare Werke, ohne sie zu löschen', async () => {
    const r = await fetchSaved([1, 2, 3], 'de', fake(200, { docs: [doc(2)] }))
    expect(r.items.map((i) => i.id)).toEqual([2])
    expect(r.missing).toEqual([1, 3])
  })

  it('wirft bei Serverfehler oder kaputter Antwort (statt leer zu bleiben)', async () => {
    await expect(fetchSaved([1], 'de', fake(500, {}))).rejects.toThrow()
    await expect(fetchSaved([1], 'de', fake(200, { kaputt: true }))).rejects.toThrow()
    await expect(
      fetchSaved([1], 'de', (async () => {
        throw new Error('offline')
      }) as unknown as typeof fetch),
    ).rejects.toThrow()
  })

  it('leere Merkliste fragt den Server nicht', async () => {
    const r = await fetchSaved([], 'de', (async () => {
      throw new Error('darf nicht aufgerufen werden')
    }) as unknown as typeof fetch)
    expect(r).toEqual({ items: [], missing: [] })
  })

  it('zeigt „verkauft", den Hinweis zu nicht sichtbaren Werken und sprechende Knöpfe', async () => {
    const r = await fetchSaved(
      [1, 2],
      'de',
      fake(200, { docs: [doc(1, { availability: 'verkauft' })] }),
    )
    const html = renderToStaticMarkup(
      <SavedGrid
        locale="de"
        items={r.items}
        onRemove={() => {}}
        gone={r.missing.length}
        onRemoveGone={() => {}}
      />,
    )
    expect(html).toContain('label__status label__status--sold">verkauft</span>')
    expect(html).toContain('Ein gemerktes Werk ist zurzeit nicht sichtbar.')
    expect(html).toContain('aria-label="Entfernen: Werk 1"')
  })

  it('leere Liste zeigt den Hinweis, nur nicht sichtbare Werke zeigen die Liste mit Hinweis', () => {
    expect(
      renderToStaticMarkup(<SavedGrid locale="en" items={[]} onRemove={() => {}} />),
    ).toContain('Nothing saved yet')
    const html = renderToStaticMarkup(
      <SavedGrid locale="en" items={[]} onRemove={() => {}} gone={2} onRemoveGone={() => {}} />,
    )
    expect(html).toContain('2 saved works are not visible right now.')
    expect(html).toContain('Remove from saved list')
  })
})
