import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  BunnyNotConfigured,
  bunnyConfig,
  bunnyEmbedUrl,
  bunnyVideoStatus,
  createBunnyVideo,
  uploadBunnyVideo,
} from '@/lib/bunnyStream'

const env = { BUNNY_STREAM_LIBRARY_ID: '827424', BUNNY_STREAM_API_KEY: 'geheim-test-key' }

describe('Bunny Stream Anbindung', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('ohne Zugangsdaten: klarer Fehler, kein Aufruf', () => {
    expect(() => bunnyConfig({})).toThrow(BunnyNotConfigured)
    expect(() =>
      bunnyConfig({ BUNNY_STREAM_LIBRARY_ID: 'abc', BUNNY_STREAM_API_KEY: 'x' }),
    ).toThrow(BunnyNotConfigured)
  })

  it('legt ein Video an und gibt die GUID zurück (Schlüssel im Header, nicht im Body)', async () => {
    vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', env.BUNNY_STREAM_LIBRARY_ID)
    vi.stubEnv('BUNNY_STREAM_API_KEY', env.BUNNY_STREAM_API_KEY)
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ guid: 'abc-123' }), { status: 200 }),
    )
    const guid = await createBunnyVideo('Titel', fetchMock as unknown as typeof fetch)
    expect(guid).toBe('abc-123')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://video.bunnycdn.com/library/827424/videos')
    expect((init.headers as Record<string, string>).AccessKey).toBe('geheim-test-key')
    expect(String(init.body)).not.toContain('geheim-test-key')
    vi.unstubAllEnvs()
  })

  it('lädt die Datei hoch und liest den Verarbeitungsstand', async () => {
    vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '827424')
    vi.stubEnv('BUNNY_STREAM_API_KEY', 'geheim-test-key')
    const put = vi.fn(async () => new Response(null, { status: 200 }))
    await uploadBunnyVideo('abc-123', new Uint8Array([1, 2, 3]), put as unknown as typeof fetch)
    const [putUrl, putInit] = put.mock.calls[0] as unknown as [string, RequestInit]
    expect(putUrl).toBe('https://video.bunnycdn.com/library/827424/videos/abc-123')
    expect(putInit.method).toBe('PUT')

    const get = vi.fn(async () => new Response(JSON.stringify({ status: 4 }), { status: 200 }))
    expect(await bunnyVideoStatus('abc-123', get as unknown as typeof fetch)).toBe(4)
    vi.unstubAllEnvs()
  })

  it('Fehler von Bunny werden als Fehlercode weitergegeben, ohne Schlüssel', async () => {
    vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '827424')
    vi.stubEnv('BUNNY_STREAM_API_KEY', 'geheim-test-key')
    const bad = vi.fn(async () => new Response('nope', { status: 401 }))
    await expect(createBunnyVideo('x', bad as unknown as typeof fetch)).rejects.toThrow(
      'create-401',
    )
    vi.unstubAllEnvs()
  })

  it('die Einbettungs-URL enthält Library und Video, aber keinen Schlüssel', () => {
    expect(bunnyEmbedUrl('abc-123', env)).toBe(
      'https://iframe.mediadelivery.net/embed/827424/abc-123',
    )
    expect(bunnyEmbedUrl('abc-123', env)).not.toContain('geheim')
  })
})
