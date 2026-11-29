import type { Locale } from './i18n'
import type { EventIn } from './viewData'

/**
 * Adresse zum Kalendereintrag eines Termins.
 * Die Demo-Datei ersetzt dieses Modul (Build-Alias), weil dort kein Server läuft.
 */
export function icsLink(
  e: Pick<EventIn, 'id'>,
  locale: Locale,
): { href: string; download?: string } {
  return { href: `/${locale}/calendar/${e.id}.ics` }
}
