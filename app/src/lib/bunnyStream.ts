/**
 * Bunny Stream (Video und Ton für Medien-Wände). Die Zugangsdaten kommen nur aus der
 * Server-Umgebung: BUNNY_STREAM_LIBRARY_ID und BUNNY_STREAM_API_KEY. Der Schlüssel ist der
 * Stream-Schlüssel der Library (Bereich API der Library), nicht der Konto-Schlüssel.
 * Der Schlüssel landet nie im Code, nie in Logs und nie in einer Antwort an den Browser.
 */
const BASE = 'https://video.bunnycdn.com'

export class BunnyNotConfigured extends Error {}
export class BunnyError extends Error {}

export function bunnyConfig(env: Record<string, string | undefined> = process.env): {
  libraryId: string
  apiKey: string
} {
  const libraryId = env.BUNNY_STREAM_LIBRARY_ID?.trim()
  const apiKey = env.BUNNY_STREAM_API_KEY?.trim()
  if (!libraryId || !apiKey || !/^\d+$/.test(libraryId))
    throw new BunnyNotConfigured('bunny-not-configured')
  return { libraryId, apiKey }
}

/** Ein Video-Objekt anlegen. Liefert die Video-ID (GUID), unter der später hochgeladen wird. */
export async function createBunnyVideo(
  title: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const { libraryId, apiKey } = bunnyConfig()
  const res = await fetchImpl(`${BASE}/library/${libraryId}/videos`, {
    method: 'POST',
    headers: { AccessKey: apiKey, accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ title: title.slice(0, 200) }),
  })
  if (!res.ok) throw new BunnyError(`create-${res.status}`)
  const json = (await res.json()) as { guid?: string }
  if (!json.guid) throw new BunnyError('create-no-guid')
  return json.guid
}

/** Videodatei hochladen (PUT). Der Body darf ein Stream sein, damit große Dateien nicht im Speicher liegen. */
export async function uploadBunnyVideo(
  videoId: string,
  body: BodyInit,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const { libraryId, apiKey } = bunnyConfig()
  const init = {
    method: 'PUT',
    headers: {
      AccessKey: apiKey,
      accept: 'application/json',
      'content-type': 'application/octet-stream',
    },
    body,
    duplex: 'half',
  } as RequestInit
  const res = await fetchImpl(`${BASE}/library/${libraryId}/videos/${videoId}`, init)
  if (!res.ok) throw new BunnyError(`upload-${res.status}`)
}

/** Ein Video-Objekt wieder löschen (Aufräumen, wenn der Upload oder das Speichern scheitert). */
export async function deleteBunnyVideo(
  videoId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const { libraryId, apiKey } = bunnyConfig()
  const res = await fetchImpl(`${BASE}/library/${libraryId}/videos/${videoId}`, {
    method: 'DELETE',
    headers: { AccessKey: apiKey, accept: 'application/json' },
  })
  if (!res.ok) throw new BunnyError(`delete-${res.status}`)
}

/** Verarbeitungsstand (Status-Zahl). Bedeutung von 4 (fertig) und 5 (Fehler) NOCH NICHT gegen die Bunny-Doku geprüft. */
export async function bunnyVideoStatus(
  videoId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number> {
  const { libraryId, apiKey } = bunnyConfig()
  const res = await fetchImpl(`${BASE}/library/${libraryId}/videos/${videoId}`, {
    headers: { AccessKey: apiKey, accept: 'application/json' },
  })
  if (!res.ok) throw new BunnyError(`status-${res.status}`)
  const json = (await res.json()) as { status?: number }
  return typeof json.status === 'number' ? json.status : -1
}

/** Einbettung für die öffentliche Seite. Enthält keinen Schlüssel. */
export function bunnyEmbedUrl(
  videoId: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const libraryId = env.BUNNY_STREAM_LIBRARY_ID?.trim() ?? ''
  return `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`
}
