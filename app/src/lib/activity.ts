import type { PayloadRequest } from 'payload'

import { isArtist, isTeam } from '@/access/roles'

export type LogArea = 'anfrage' | 'bewerbung'

/** Text für „Erledigt“ je Statuswechsel. */
export function outcomeText(area: LogArea, from: string | undefined, to: string): string {
  if (area === 'anfrage') {
    if (from === 'zur-pruefung' && to === 'weitergeleitet') return 'freigegeben'
    return (
      (
        {
          weitergeleitet: 'weitergeleitet',
          beantwortet: 'beantwortet',
          verkauft: 'als verkauft vermerkt',
          abgeschlossen: 'abgeschlossen',
          spam: 'als Spam markiert',
          'zur-pruefung': 'zur Prüfung gestellt',
          neu: 'zurück auf neu',
        } as Record<string, string>
      )[to] ?? `Stand: ${to}`
    )
  }
  return (
    (
      {
        eingeladen: 'eingeladen',
        hochgeladen: 'Unterlagen eingegangen',
        abstimmung: 'in Abstimmung',
        aufgenommen: 'Zugang freigeschaltet',
        abgelehnt: 'abgelehnt',
      } as Record<string, string>
    )[to] ?? `Stand: ${to}`
  )
}

/**
 * Schreibt einen Protokolleintrag. Wer es war, ergibt sich aus der Anfrage:
 * Team, Künstler*in, sonst Automatik (öffentliches Formular, Warteschlange).
 * Ein Fehler hier darf die eigentliche Änderung nie verhindern.
 */
export async function logStatusChange(
  req: PayloadRequest,
  entry: { area: LogArea; docId: string | number; title: string; from?: string; to: string },
) {
  // Der Endpunkt „Beantwortet" läuft ohne Anmeldung und sagt über den Kontext, wer handelt
  const actor =
    req.context?.actor === 'kuenstler'
      ? 'kuenstler'
      : isTeam(req.user)
        ? 'team'
        : isArtist(req.user)
          ? 'kuenstler'
          : 'auto'
  try {
    await req.payload.create({
      collection: 'activity-log',
      overrideAccess: true,
      data: {
        area: entry.area,
        docId: String(entry.docId),
        title: entry.title,
        from: entry.from,
        to: entry.to,
        outcome: outcomeText(entry.area, entry.from, entry.to),
        actor,
        user: actor === 'team' ? (req.user as { id: number }).id : undefined,
      },
    })
  } catch (err) {
    req.payload.logger.error({ err }, 'Protokoll konnte nicht geschrieben werden')
  }
}
