import { onSavedChange, readSaved, writeSaved } from './saved'

/* Abgleich der Merkliste mit dem Konto (Konzept, 30.11.2026).
 *
 * - Beim Anmelden: die Liste vom Gerät wird mit der im Konto zusammengeführt; danach gilt die Liste
 *   aus dem Konto auf jedem Gerät.
 * - Danach gehen nur Änderungen („add" / „remove") an den Server, nie die ganze Liste. So
 *   überschreiben sich zwei Geräte nicht gegenseitig.
 * - Klappt das Senden nicht (offline), merkt sich das Gerät die entfernten Werke und schickt sie
 *   beim nächsten Besuch nach; sonst käme ein entferntes Werk aus dem Konto zurück.
 * - Gehört die Liste auf dem Gerät einem anderen Konto (gemeinsam genutztes Gerät), wird sie verworfen.
 */

const OWNER_KEY = 'lart-saved-owner'
const PENDING_KEY = 'lart-saved-pending'
const ENDPOINT = '/api/users/saved'

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {}
}

const pendingRemove = (): number[] => {
  try {
    const v = JSON.parse(read(PENDING_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []
  } catch {
    return []
  }
}

/** Beim Abmelden: Liste und Merker vom Gerät nehmen (die Liste gehört jetzt dem Konto). */
export function clearSavedOnDevice() {
  write(OWNER_KEY, null)
  write(PENDING_KEY, null)
  writeSaved([])
}

/**
 * Startet den Abgleich für die angemeldete Person. Gibt eine Funktion zum Beenden zurück.
 * `fetchImpl` ist nur für Tests austauschbar.
 */
export function startSavedSync(userId: number, fetchImpl: typeof fetch = fetch): () => void {
  let inflight = 0
  let chain: Promise<unknown> = Promise.resolve()
  let stopped = false

  const post = async (body: { add?: number[]; remove?: number[] }): Promise<number[] | null> => {
    try {
      const res = await fetchImpl(ENDPOINT, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) return null
      const json = await res.json()
      return Array.isArray(json?.ids) ? json.ids : null
    } catch {
      return null
    }
  }

  /** Alle Sendungen laufen nacheinander. Die Antwort wird erst übernommen, wenn nichts mehr offen ist. */
  const send = (body: { add?: number[]; remove?: number[] }) => {
    inflight++
    chain = chain.then(async () => {
      const ids = await post(body)
      inflight--
      if (stopped) return
      if (ids) {
        // erledigte Entfernungen aus der Merkliste für später nehmen
        const done = body.remove ?? []
        if (done.length)
          write(PENDING_KEY, JSON.stringify(pendingRemove().filter((x) => !done.includes(x))))
        if (inflight === 0) writeSaved(ids)
      } else if (body.remove?.length) {
        write(PENDING_KEY, JSON.stringify([...new Set([...pendingRemove(), ...body.remove])]))
      }
    })
  }

  // Liste eines anderen Kontos auf diesem Gerät verwerfen
  const owner = read(OWNER_KEY)
  if (owner && owner !== String(userId)) {
    write(PENDING_KEY, null)
    writeSaved([], false)
  }
  write(OWNER_KEY, String(userId))

  // Zusammenführen: alles vom Gerät hinzufügen, nachzuholende Entfernungen mitschicken
  const remove = pendingRemove()
  const add = readSaved().filter((id) => !remove.includes(id))
  send({ add, remove })

  onSavedChange((change) => {
    if (change.add?.length) {
      // wieder gemerkt: nicht mehr als „zu entfernen" vormerken
      write(PENDING_KEY, JSON.stringify(pendingRemove().filter((x) => !change.add!.includes(x))))
    }
    send(change)
  })

  return () => {
    stopped = true
    onSavedChange(null)
  }
}
