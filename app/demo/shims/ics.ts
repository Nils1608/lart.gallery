import type { Locale } from '@/lib/i18n'
import type { EventIn } from '@/lib/viewData'

/** Demo: Kalendereintrag als Datei in der Adresse selbst (es gibt keinen Server). */
export function icsLink(e: EventIn, _locale: Locale): { href: string; download?: string } {
  void _locale
  const stamp = (d: string) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    `UID:${e.id}@lart.gallery`,
    `DTSTART:${stamp(e.start)}`,
    ...(e.end ? [`DTEND:${stamp(e.end)}`] : []),
    `SUMMARY:${e.title}`,
    `LOCATION:${e.place}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  return {
    href: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`,
    download: `lart-${e.id}.ics`,
  }
}
